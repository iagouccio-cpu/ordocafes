import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, FormEvent } from "react";
import { Loader2, Search, MapPin, Copy, CheckCheck, QrCode, CreditCard } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart, brl } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile } from "@/lib/profile";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";

const PIX_KEY = "66671353000121";
const PIX_KEY_FORMATTED = "66.671.353/0001-21";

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

  const [step, setStep] = useState<"shipping" | "address" | "pix" | "card">("shipping");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "card">("pix");
  const [cardClientSecret, setCardClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [profile, setProfile] = useState<ProfileData>({
    full_name: "", cpf: "", phone: "",
    zip_code: "", street: "", number: "", complement: "",
    neighborhood: "", city: "", state: "",
  });

  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [shipping, setShipping] = useState<"retirada" | "entrega">("retirada");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderItemsSnapshot, setOrderItemsSnapshot] = useState<typeof items>([]);
  const [orderShipping, setOrderShipping] = useState<"retirada" | "entrega">("retirada");
  const [orderProfileSnapshot, setOrderProfileSnapshot] = useState<ProfileData | null>(null);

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

  const handleAddressSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const required: (keyof ProfileData)[] = shipping === "entrega"
      ? ["full_name", "cpf", "phone", "zip_code", "street", "number", "neighborhood", "city", "state"]
      : ["full_name", "cpf", "phone"];
    const missing = required.filter((f) => !profile[f]?.trim());
    if (missing.length > 0) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    void confirmAndProceed();
  };

  const confirmAndProceed = async () => {
    setSaving(true);
    setError(null);

    await supabase.from("profiles").upsert(
      { user_id: user!.id, ...profile },
      { onConflict: "user_id" },
    );

    const shippingCostCents = shipping === "retirada" ? 0 : 2000;
    const orderTotalCents = totalCents + shippingCostCents;

    // Tentamos persistir o pedido mas se RLS bloquear seguimos pro PIX mesmo assim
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
          payment_method: paymentMethod,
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
      // Ignora — vamos pro PIX com fallback de id local
    }

    setOrderId(newOrderId ?? `LOCAL-${Date.now().toString(36).toUpperCase()}`);
    setOrderTotal(orderTotalCents);
    setOrderItemsSnapshot(items);
    setOrderShipping(shipping);
    setOrderProfileSnapshot(profile);

    if (paymentMethod === "card") {
      if (!newOrderId) {
        setSaving(false);
        setError("Não conseguimos registrar seu pedido. Tente novamente ou pague via PIX.");
        return;
      }
      try {
        const { data, error: fnError } = await supabase.functions.invoke("create-order-checkout", {
          body: {
            order_id: newOrderId,
            payment_method: "card",
            environment: getStripeEnvironment(),
            returnUrl: `${window.location.origin}/pedido/sucesso?session_id={CHECKOUT_SESSION_ID}`,
          },
        });
        if (fnError || !data?.clientSecret) {
          throw new Error(fnError?.message || "Falha ao iniciar pagamento com cartão");
        }
        setCardClientSecret(data.clientSecret);
        clearCart();
        setStep("card");
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setSaving(false);
      }
      return;
    }

    setSaving(false);
    clearCart();
    setStep("pix");
  };

  const whatsappLink = () => {
    const p = orderProfileSnapshot;
    const itemsText = orderItemsSnapshot
      .map((it) => `• ${it.productName} — ${it.label} × ${it.quantity} (${brl(it.price_cents * it.quantity)})`)
      .join("\n");
    const addressLine = p
      ? `${p.street}, ${p.number}${p.complement ? " " + p.complement : ""} — ${p.neighborhood}, ${p.city}/${p.state} — CEP ${p.zip_code}`
      : "—";
    const msg = `Olá! Acabei de fazer um pedido na loja Ordo.

*Pedido:* ${orderId ?? "—"}
*Total:* ${brl(orderTotal)}

*Itens:*
${itemsText}

*Entrega:* ${orderShipping === "retirada" ? "Retirada no Faria Lima Plaza" : `Endereço: ${addressLine}`}

*Nome:* ${p?.full_name ?? "—"}
*CPF:* ${p?.cpf ?? "—"}

Já vou fazer o PIX!`;
    return `https://wa.me/5541991062525?text=${encodeURIComponent(msg)}`;
  };

  const copyKey = () => {
    navigator.clipboard.writeText(PIX_KEY);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (items.length === 0 && step !== "pix" && step !== "card") return null;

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
      {step !== "pix" && step !== "card" && (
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
      )}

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

          <form onSubmit={handleAddressSubmit} className="mt-8 space-y-6">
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

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Forma de pagamento
              </p>
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${paymentMethod === "pix" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
                <input type="radio" name="payment" value="pix" checked={paymentMethod === "pix"} onChange={() => setPaymentMethod("pix")} className="accent-ember" />
                <QrCode className="h-4 w-4 text-ember shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">PIX</p>
                  <p className="text-xs text-muted-foreground">Pague pelo app do seu banco e envie a confirmação no WhatsApp.</p>
                </div>
              </label>
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${paymentMethod === "card" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
                <input type="radio" name="payment" value="card" checked={paymentMethod === "card"} onChange={() => setPaymentMethod("card")} className="accent-ember" />
                <CreditCard className="h-4 w-4 text-ember shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Cartão de crédito</p>
                  <p className="text-xs text-muted-foreground">Até 12x — juros do parcelamento aplicados pela bandeira.</p>
                </div>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {paymentMethod === "card" ? "Pagar com cartão" : "Ir para pagamento PIX"}
            </button>
            <p className="text-xs text-muted-foreground">
              Ao ir para pagamento, você concorda com eventuais comunicações por WhatsApp.
            </p>
          </form>
        </section>
      ) : step === "card" ? (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 3 de 3 · Pagamento com cartão
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Quase lá — preencha os dados do cartão
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Total: <strong className="text-foreground">{brl(orderTotal)}</strong> · Pedido {orderId?.slice(0, 8).toUpperCase()}
          </p>
          <div className="mt-6">
            {cardClientSecret ? (
              <EmbeddedCheckoutProvider
                stripe={getStripe()}
                options={{ clientSecret: cardClientSecret }}
              >
                <EmbeddedCheckout />
              </EmbeddedCheckoutProvider>
            ) : (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 3 de 3 · Pagamento via PIX
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Quase lá — pague agora
          </h2>

          <div className="mt-6 rounded-2xl border border-ember/30 bg-ember/5 p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Valor a pagar
            </p>
            <p className="mt-1 font-display text-4xl font-black text-ember">
              {brl(orderTotal)}
            </p>
          </div>

          <div className="mt-6 flex justify-center">
            <img
              src="/pix-qr.png"
              alt="QR Code PIX"
              className="h-72 w-72 rounded-2xl border border-border bg-white object-contain shadow-soft"
            />
          </div>

          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-border bg-background p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Chave PIX (CNPJ)
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <p className="flex-1 min-w-0 break-all font-mono text-lg font-semibold text-foreground">
                  {PIX_KEY_FORMATTED}
                </p>
                <button
                  onClick={copyKey}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:border-ember hover:text-ember transition-colors"
                >
                  {copied ? (
                    <><CheckCheck className="h-3.5 w-3.5 text-green-600" /> Copiado!</>
                  ) : (
                    <><Copy className="h-3.5 w-3.5" /> Copiar</>
                  )}
                </button>
              </div>
            </div>

            {orderId && (
              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Código do pedido
                </p>
                <p className="mt-1 font-mono text-sm text-foreground">{orderId.slice(0, 8).toUpperCase()}</p>
              </div>
            )}
          </div>

          <div className="mt-6 rounded-xl bg-secondary/60 p-4 text-sm text-muted-foreground space-y-1">
            <p>1. Abra seu app de banco e escaneie o QR code acima (ou use a chave CNPJ).</p>
            <p>2. <strong>Digite manualmente o valor do pedido: {brl(orderTotal)}</strong> — este QR não tem valor pré-definido.</p>
            <p>3. Conclua o pagamento.</p>
            <p>4. Envie a confirmação da compra via WhatsApp para finalizarmos o pedido.</p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-green-600 px-7 py-3.5 text-sm font-semibold text-white hover:bg-green-700 transition-colors"
            >
              Enviar Confirmação de Compra
            </a>
            <Link
              to="/minha-conta"
              className="inline-flex items-center gap-2 rounded-full border border-ember px-7 py-3.5 text-sm font-semibold text-ember hover:bg-ember hover:text-ember-foreground transition-colors"
            >
              Ver meus pedidos
            </Link>
          </div>
        </section>
      )}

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
