import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Search, MapPin, QrCode, CreditCard, Copy, Check } from "lucide-react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useAuth } from "@/contexts/AuthContext";
import { useCart, brl } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile } from "@/lib/profile";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { whatsappLink } from "@/lib/site";

const PIX_KEY = "66671353000121";
const PIX_KEY_LABEL = "CNPJ 66.671.353/0001-21";
const PIX_RECIPIENT = "Ordo Cafés Especiais";

export const Route = createFileRoute("/_authenticated/comprar/checkout")({
  head: () => ({
    meta: [
      { title: "Finalizar compra — Ordo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ComprarCheckoutPage,
});

interface ProfileData {
  full_name: string;
  cpf: string;
  phone: string;
  zip_code: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

function ComprarCheckoutPage() {
  const { user } = useAuth();
  const { items, totalCents, clearCart } = useCart();
  const navigate = useNavigate();

  const [step, setStep] = useState<"shipping" | "address" | "payment" | "pix" | "card">("shipping");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderTotal, setOrderTotal] = useState<number>(0);
  const [pixCopied, setPixCopied] = useState(false);

  const [profile, setProfile] = useState<ProfileData>({
    full_name: "", cpf: "", phone: "",
    zip_code: "", street: "", number: "", complement: "",
    neighborhood: "", city: "", state: "",
  });

  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [shipping, setShipping] = useState<"retirada" | "entrega">("retirada");

  useEffect(() => {
    if (!loading && items.length === 0 && step !== "pix" && step !== "card") {
      navigate({ to: "/produtos" });
    }
  }, [items, loading, step]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchProfile(user.id).then((p) => {
      if (!active || !p) { setLoading(false); return; }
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
      setLoading(false);
    });
    return () => { active = false; };
  }, [user]);

  const lookupCep = async (rawCep: string) => {
    const cep = rawCep.replace(/\D/g, "");
    if (cep.length !== 8) return;
    setCepError(null);
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) { setCepError("CEP não encontrado"); return; }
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

  const validateAddress = (): boolean => {
    setError(null);
    const required: (keyof ProfileData)[] = shipping === "entrega"
      ? ["full_name", "cpf", "phone", "zip_code", "street", "number", "neighborhood", "city", "state"]
      : ["full_name", "cpf", "phone"];
    const missing = required.filter((f) => !profile[f]?.trim());
    if (missing.length > 0) {
      setError("Preencha todos os campos obrigatórios.");
      return false;
    }
    return true;
  };

  const handleProceedToPayment = async () => {
    setError(null);
    if (!validateAddress()) return;
    setSaving(true);

    await supabase.from("profiles").upsert(
      { user_id: user!.id, ...profile },
      { onConflict: "user_id" },
    );

    const shippingCostCents = shipping === "retirada" ? 0 : 2000;
    const orderTotalCents = totalCents + shippingCostCents;

    let newOrderId: string | null = null;
    try {
      const { data: orderData } = await supabase
        .from("orders")
        .insert({
          user_id: user!.id,
          status: "pending_payment",
          shipping_method: shipping === "retirada" ? "pickup" : "melhor_envio",
          shipping_cents: shippingCostCents,
          shipping_service: shipping === "retirada" ? "Retirada — Faria Lima Plaza" : "Valor fixo para todo o Brasil. Entre em contato para combinar os detalhes.",
          subtotal_cents: totalCents,
          total_cents: orderTotalCents,
          payment_method: "pending",
          ship_full_name: profile.full_name,
          ship_phone: profile.phone,
          ship_cpf: profile.cpf,
          ship_zip: profile.zip_code,
          ship_street: profile.street,
          ship_number: profile.number,
          ship_complement: profile.complement || null,
          ship_neighborhood: profile.neighborhood,
          ship_city: profile.city,
          ship_state: profile.state,
        })
        .select("id")
        .single();
      if (orderData) {
        newOrderId = orderData.id;
        const orderItemsPayload = items.map((it) => ({
          order_id: orderData.id,
          variant_id: it.variantId,
          quantity: it.quantity,
          unit_price_cents: it.price_cents,
          subtotal_cents: it.price_cents * it.quantity,
          product_name: it.productName,
          variant_label: it.label,
        }));
        await supabase.from("order_items").insert(orderItemsPayload);
      }
    } catch {
      // ignore
    }

    if (!newOrderId) {
      // Fallback: gera ref local para PIX/WhatsApp mesmo se RLS bloquear
      newOrderId = `LOCAL-${Date.now()}`;
    }
    setOrderId(newOrderId);
    setOrderTotal(orderTotalCents);
    setSaving(false);
    setStep("payment");
  };

  const handleChoosePix = async () => {
    if (orderId && !orderId.startsWith("LOCAL-")) {
      await supabase.from("orders").update({ payment_method: "pix" }).eq("id", orderId);
    }
    setStep("pix");
  };

  const handleChooseCard = async () => {
    if (orderId && !orderId.startsWith("LOCAL-")) {
      await supabase.from("orders").update({ payment_method: "card" }).eq("id", orderId);
    }
    setStep("card");
  };

  const copyPix = async () => {
    try {
      await navigator.clipboard.writeText(PIX_KEY);
      setPixCopied(true);
      setTimeout(() => setPixCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const fetchCardClientSecret = async (): Promise<string> => {
    if (!orderId) throw new Error("Pedido não encontrado");
    const { data, error: fnError } = await supabase.functions.invoke("create-order-checkout", {
      body: {
        order_id: orderId,
        returnUrl: `${window.location.origin}/pedido/sucesso?session_id={CHECKOUT_SESSION_ID}&order_id=${orderId}`,
        environment: getStripeEnvironment(),
        payment_method: "card",
      },
    });
    if (fnError || !data?.clientSecret) {
      let msg = fnError?.message || "Falha ao iniciar pagamento";
      const ctx = (fnError as unknown as { context?: Response })?.context;
      if (ctx && typeof ctx.json === "function") {
        try { const p = await ctx.json(); if (p?.error) msg = p.error; } catch { /* ignore */ }
      }
      throw new Error(msg);
    }
    // Limpa carrinho assim que o checkout abre
    clearCart();
    return data.clientSecret as string;
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // PIX manual screen
  if (step === "pix" && orderId) {
    const refShort = orderId.slice(0, 8);
    const waMsg = `Olá! Acabei de fazer o pedido *${refShort}* no site da Ordo Cafés.\n\nValor: ${brl(orderTotal)}\nForma: PIX (${PIX_KEY_LABEL})\n\nSegue o comprovante do pagamento.`;
    return (
      <div className="mx-auto max-w-2xl px-5 py-12 md:py-16">
        <div className="mb-6">
          <button onClick={() => setStep("payment")} className="text-sm text-muted-foreground hover:text-ember">
            ← Voltar
          </button>
        </div>
        <h1 className="font-display text-3xl font-black text-foreground md:text-4xl">
          Pagamento via PIX
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Use a chave abaixo no app do seu banco. Depois, envie o comprovante pelo WhatsApp e a gente confirma seu pedido.
        </p>

        <div className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Valor a pagar</p>
          <p className="mt-2 font-display text-3xl font-black text-foreground">{brl(orderTotal)}</p>

          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Chave PIX ({PIX_KEY_LABEL.startsWith("CNPJ") ? "CNPJ" : "Chave"})</p>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-background p-3">
              <code className="flex-1 break-all text-sm font-mono text-foreground">{PIX_KEY}</code>
              <button
                onClick={copyPix}
                className="inline-flex items-center gap-1.5 rounded-md bg-ember px-3 py-1.5 text-xs font-semibold text-ember-foreground"
              >
                {pixCopied ? <><Check className="h-3.5 w-3.5" /> Copiado</> : <><Copy className="h-3.5 w-3.5" /> Copiar</>}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Recebedor: {PIX_RECIPIENT}</p>
          </div>

          <p className="mt-6 text-xs text-muted-foreground">
            Referência do pedido: <span className="font-mono">{refShort}</span>
          </p>
        </div>

        <a
          href={whatsappLink(waMsg)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ember px-7 py-4 text-sm font-semibold text-ember-foreground hover:scale-[1.01]"
          onClick={() => { clearCart(); }}
        >
          Enviar comprovante pelo WhatsApp
        </a>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Assim que recebermos, confirmamos seu pedido por e-mail.
        </p>
      </div>
    );
  }

  // Stripe card screen
  if (step === "card" && orderId) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-12 md:py-16">
        <div className="mb-6">
          <button onClick={() => setStep("payment")} className="text-sm text-muted-foreground hover:text-ember">
            ← Voltar
          </button>
        </div>
        <h1 className="font-display text-3xl font-black text-foreground md:text-4xl">
          Pagamento com cartão
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Processado com segurança pela Stripe. Aceitamos crédito em até 12x.
        </p>
        <div className="mt-8 rounded-2xl border border-border bg-card p-2 shadow-soft md:p-4">
          <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret: fetchCardClientSecret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return null;
  }

  // Payment method selection
  if (step === "payment" && orderId) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-12 md:py-16">
        <div className="mb-6">
          <button onClick={() => setStep("address")} className="text-sm text-muted-foreground hover:text-ember">
            ← Voltar
          </button>
        </div>
        <h1 className="font-display text-3xl font-black text-foreground md:text-4xl">
          Escolha como pagar
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Total: <span className="font-semibold text-foreground">{brl(orderTotal)}</span>
        </p>

        <div className="mt-8 grid gap-3">
          <button
            onClick={handleChoosePix}
            className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 text-left shadow-soft transition-colors hover:border-ember"
          >
            <QrCode className="h-6 w-6 text-ember shrink-0" />
            <div className="flex-1">
              <p className="font-semibold text-foreground">PIX</p>
              <p className="text-xs text-muted-foreground">Pague no app do seu banco. Confirmação manual via WhatsApp.</p>
            </div>
            <span className="text-xs font-semibold text-ember">Mais rápido</span>
          </button>

          <button
            onClick={handleChooseCard}
            className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 text-left shadow-soft transition-colors hover:border-ember"
          >
            <CreditCard className="h-6 w-6 text-ember shrink-0" />
            <div className="flex-1">
              <p className="font-semibold text-foreground">Cartão de crédito</p>
              <p className="text-xs text-muted-foreground">Até 12x. Processado pela Stripe.</p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <CheckoutShippingAndAddress
      step={step as "shipping" | "address"}
      setStep={(s) => setStep(s)}
      items={items}
      totalCents={totalCents}
      profile={profile}
      setProfile={setProfile}
      shipping={shipping}
      setShipping={setShipping}
      cepLoading={cepLoading}
      cepError={cepError}
      lookupCep={lookupCep}
      setCepError={setCepError}
      error={error}
      saving={saving}
      handleProceedToPayment={handleProceedToPayment}
    />
  );
}

function CheckoutShippingAndAddress(props: {
  step: "shipping" | "address";
  setStep: (s: "shipping" | "address") => void;
  items: ReturnType<typeof useCart>["items"];
  totalCents: number;
  profile: ProfileData;
  setProfile: (p: ProfileData) => void;
  shipping: "retirada" | "entrega";
  setShipping: (s: "retirada" | "entrega") => void;
  cepLoading: boolean;
  cepError: string | null;
  setCepError: (s: string | null) => void;
  lookupCep: (cep: string) => void;
  error: string | null;
  saving: boolean;
  handleProceedToPayment: () => void;
}) {
  const {
    step, setStep, items, totalCents, profile, setProfile,
    shipping, setShipping, cepLoading, cepError, setCepError, lookupCep,
    error, saving, handleProceedToPayment,
  } = props;

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 md:py-20">
      <div className="mb-8">
        <Link to="/produtos" className="text-sm text-muted-foreground hover:text-ember">
          ← Voltar à loja
        </Link>
        <h1 className="mt-4 font-display text-3xl font-black text-foreground md:text-4xl">
          Finalizar compra
        </h1>
      </div>

      <section className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Resumo</p>
        <ul className="mt-3 space-y-2">
          {items.map((it) => (
            <li key={it.variantId} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {it.productName} — {it.label} × {it.quantity}
              </span>
              <span className="font-semibold">{brl(it.price_cents * it.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm font-semibold">
          <span>Subtotal</span>
          <span>{brl(totalCents)}</span>
        </div>
      </section>

      {step === "shipping" ? (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 1 de 3 · Forma de entrega
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Como você quer receber?
          </h2>

          <div className="mt-8 space-y-2">
            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${shipping === "retirada" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
              <input type="radio" name="shipping" value="retirada" checked={shipping === "retirada"} onChange={() => setShipping("retirada")} className="accent-ember" />
              <MapPin className="h-4 w-4 text-ember shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">Retirada grátis</p>
                <p className="text-xs text-muted-foreground">Faria Lima Plaza — Pinheiros, SP</p>
              </div>
              <span className="text-sm font-bold text-ember">R$ 0,00</span>
            </label>

            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${shipping === "entrega" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
              <input type="radio" name="shipping" value="entrega" checked={shipping === "entrega"} onChange={() => setShipping("entrega")} className="accent-ember" />
              <QrCode className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">Entrega — Correios / Transportadora</p>
                <p className="text-xs text-muted-foreground">Valor fixo para todo o Brasil. Entre em contato para combinar os detalhes.</p>
              </div>
              <span className="text-sm font-bold text-muted-foreground">R$ 20,00</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => setStep("address")}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02]"
          >
            Continuar
          </button>
        </section>
      ) : (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 2 de 3 · {shipping === "entrega" ? "Endereço e contato" : "Seus dados de contato"}
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            {shipping === "entrega" ? "Para onde enviamos?" : "Como te chamamos?"}
          </h2>

          <button
            type="button"
            onClick={() => setStep("shipping")}
            className="mt-3 text-xs text-muted-foreground hover:text-ember"
          >
            ← Alterar forma de entrega
          </button>

          <div className="mt-8 space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Nome completo" value={profile.full_name} onChange={(v) => setProfile({ ...profile, full_name: v })} required className="md:col-span-2" />
              <Field label="CPF" value={profile.cpf} onChange={(v) => setProfile({ ...profile, cpf: v })} placeholder="000.000.000-00" required />
              <Field label="Telefone (WhatsApp)" value={profile.phone} onChange={(v) => setProfile({ ...profile, phone: v })} placeholder="(11) 99999-9999" required />
              {shipping === "entrega" && (
                <>
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                      CEP <span className="ml-1 text-ember">*</span>
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        required
                        value={profile.zip_code}
                        placeholder="01310-100"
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
                        onClick={() => lookupCep(profile.zip_code)}
                        disabled={cepLoading}
                        className="inline-flex items-center justify-center rounded-lg border border-border px-3 text-muted-foreground hover:bg-secondary disabled:opacity-60"
                        aria-label="Buscar CEP"
                      >
                        {cepLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                      </button>
                    </div>
                    {cepError && <p className="mt-1 text-xs text-destructive">{cepError}</p>}
                  </div>
                  <Field label="Rua" value={profile.street} onChange={(v) => setProfile({ ...profile, street: v })} required className="md:col-span-2" />
                  <Field label="Número" value={profile.number} onChange={(v) => setProfile({ ...profile, number: v })} required />
                  <Field label="Complemento" value={profile.complement} onChange={(v) => setProfile({ ...profile, complement: v })} />
                  <Field label="Bairro" value={profile.neighborhood} onChange={(v) => setProfile({ ...profile, neighborhood: v })} required />
                  <Field label="Cidade" value={profile.city} onChange={(v) => setProfile({ ...profile, city: v })} required />
                  <Field label="UF" value={profile.state} onChange={(v) => setProfile({ ...profile, state: v.toUpperCase().slice(0, 2) })} placeholder="SP" required />
                </>
              )}
            </div>

            {error && (
              <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
            )}

            <div className="rounded-xl border border-border bg-secondary/30 p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                Pagamento
              </p>
              <div className="flex items-center gap-3 text-sm text-foreground">
                <QrCode className="h-4 w-4 text-ember shrink-0" />
                <CreditCard className="h-4 w-4 text-ember shrink-0" />
                <span>PIX ou cartão (até 12x) — você escolhe na próxima tela.</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleProceedToPayment}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Continuar para pagamento — {brl(totalCents + (shipping === "retirada" ? 0 : 2000))}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
      setSaving(false);
      setError("Não conseguimos registrar seu pedido. Tente novamente em instantes.");
      return;
    }
    try {
      const { data, error: fnError } = await supabase.functions.invoke("mercadopago-create-preference", {
        body: {
          order_id: newOrderId,
          environment: getPaymentEnvironment(),
        },
      });
      if (fnError || !data?.init_point) {
        throw new Error(fnError?.message || "Falha ao iniciar pagamento");
      }
      clearCart();
      // Redireciona para o Checkout Pro do Mercado Pago
      window.location.href = data.init_point as string;
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 md:py-20">
      <div className="mb-8">
        <Link to="/produtos" className="text-sm text-muted-foreground hover:text-ember">
          ← Voltar à loja
        </Link>
        <h1 className="mt-4 font-display text-3xl font-black text-foreground md:text-4xl">
          Finalizar compra
        </h1>
      </div>

      {/* Order summary */}
      <section className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Resumo</p>
          <ul className="mt-3 space-y-2">
            {items.map((it) => (
              <li key={it.variantId} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {it.productName} — {it.label} × {it.quantity}
                </span>
                <span className="font-semibold">{brl(it.price_cents * it.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm font-semibold">
            <span>Subtotal</span>
            <span>{brl(totalCents)}</span>
          </div>
      </section>

      {step === "shipping" ? (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 1 de 3 · Forma de entrega
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Como você quer receber?
          </h2>

          <div className="mt-8 space-y-2">
            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${shipping === "retirada" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
              <input type="radio" name="shipping" value="retirada" checked={shipping === "retirada"} onChange={() => setShipping("retirada")} className="accent-ember" />
              <MapPin className="h-4 w-4 text-ember shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">Retirada grátis</p>
                <p className="text-xs text-muted-foreground">Faria Lima Plaza — Pinheiros, SP</p>
              </div>
              <span className="text-sm font-bold text-ember">R$ 0,00</span>
            </label>

            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${shipping === "entrega" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
              <input type="radio" name="shipping" value="entrega" checked={shipping === "entrega"} onChange={() => setShipping("entrega")} className="accent-ember" />
              <QrCode className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">Entrega — Correios / Transportadora</p>
                <p className="text-xs text-muted-foreground">Valor fixo para todo o Brasil. Entre em contato para combinar os detalhes.</p>
              </div>
              <span className="text-sm font-bold text-muted-foreground">R$ 20,00</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => setStep("address")}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02]"
          >
            Continuar
          </button>
        </section>
      ) : step === "address" ? (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 2 de 2 · {shipping === "entrega" ? "Endereço, contato e pagamento" : "Seus dados de contato e pagamento"}
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            {shipping === "entrega" ? "Para onde enviamos?" : "Como te chamamos?"}
          </h2>

          <button
            type="button"
            onClick={() => setStep("shipping")}
            className="mt-3 text-xs text-muted-foreground hover:text-ember"
          >
            ← Alterar forma de entrega
          </button>

          <div className="mt-8 space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Nome completo" value={profile.full_name} onChange={(v) => setProfile({ ...profile, full_name: v })} required className="md:col-span-2" />
              <Field label="CPF" value={profile.cpf} onChange={(v) => setProfile({ ...profile, cpf: v })} placeholder="000.000.000-00" required />
              <Field label="Telefone (WhatsApp)" value={profile.phone} onChange={(v) => setProfile({ ...profile, phone: v })} placeholder="(11) 99999-9999" required />
              {shipping === "entrega" && (
              <>
              <div>
                <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  CEP <span className="ml-1 text-ember">*</span>
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    required
                    value={profile.zip_code}
                    placeholder="01310-100"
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
                    onClick={() => lookupCep(profile.zip_code)}
                    disabled={cepLoading}
                    className="inline-flex items-center justify-center rounded-lg border border-border px-3 text-muted-foreground hover:bg-secondary disabled:opacity-60"
                    aria-label="Buscar CEP"
                  >
                    {cepLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  </button>
                </div>
                {cepError && <p className="mt-1 text-xs text-destructive">{cepError}</p>}
              </div>
              <Field label="Rua" value={profile.street} onChange={(v) => setProfile({ ...profile, street: v })} required className="md:col-span-2" />
              <Field label="Número" value={profile.number} onChange={(v) => setProfile({ ...profile, number: v })} required />
              <Field label="Complemento" value={profile.complement} onChange={(v) => setProfile({ ...profile, complement: v })} />
              <Field label="Bairro" value={profile.neighborhood} onChange={(v) => setProfile({ ...profile, neighborhood: v })} required />
              <Field label="Cidade" value={profile.city} onChange={(v) => setProfile({ ...profile, city: v })} required />
              <Field label="UF" value={profile.state} onChange={(v) => setProfile({ ...profile, state: v.toUpperCase().slice(0, 2) })} placeholder="SP" required />
              </>
              )}
            </div>

            {error && (
              <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
            )}

            <div className="rounded-xl border border-border bg-secondary/30 p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                Pagamento
              </p>
              <div className="flex items-center gap-3 text-sm text-foreground">
                <QrCode className="h-4 w-4 text-ember shrink-0" />
                <CreditCard className="h-4 w-4 text-ember shrink-0" />
                <span>PIX ou cartão (até 12x) — você escolhe na próxima tela.</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleProceedToPayment}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Continuar para pagamento — {brl(totalCents + (shipping === "retirada" ? 0 : 2000))}
            </button>

            <p className="text-xs text-muted-foreground">
              Pagamento processado com segurança pelo Mercado Pago.
            </p>
          </div>
        </section>
      ) : null}

    </div>
  );
}

function Field({
  label, value, onChange, placeholder, required, className,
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
        {label}{required && <span className="ml-1 text-ember">*</span>}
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
