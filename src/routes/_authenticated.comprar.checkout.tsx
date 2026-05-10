import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, FormEvent } from "react";
import { Loader2, Search, MapPin, Truck } from "lucide-react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useAuth } from "@/contexts/AuthContext";
import { useCart, brl } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile } from "@/lib/profile";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";

export const Route = createFileRoute("/_authenticated/comprar/checkout")({
  head: () => ({
    meta: [
      { title: "Finalizar compra — Ordo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ComprarCheckoutPage,
});

interface ShippingOption {
  id: string;
  service_name: string;
  company_name: string;
  price_cents: number;
  delivery_days: number | null;
}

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

  const [step, setStep] = useState<"address" | "payment">("address");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [profile, setProfile] = useState<ProfileData>({
    full_name: "", cpf: "", phone: "",
    zip_code: "", street: "", number: "", complement: "",
    neighborhood: "", city: "", state: "",
  });

  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);

  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [selectedShipping, setSelectedShipping] = useState<"retirada" | string>("retirada");

  const [orderId, setOrderId] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Redirect if cart is empty
  useEffect(() => {
    if (!loading && items.length === 0 && step === "address") {
      navigate({ to: "/marketplace" });
    }
  }, [items, loading, step]);

  // Load profile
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

  const calculateShipping = async (zipCode: string) => {
    const cep = zipCode.replace(/\D/g, "");
    if (cep.length !== 8 || items.length === 0) return;
    setShippingLoading(true);
    const shippingItems = items.map((it) => ({
      weight_grams: it.weight_grams ?? 200,
      quantity: it.quantity,
    }));
    const { data, error: fnErr } = await supabase.functions.invoke("calculate-shipping", {
      body: { zip_code: cep, items: shippingItems },
    });
    setShippingLoading(false);
    if (fnErr || !data?.options) return;
    setShippingOptions(data.options as ShippingOption[]);
  };

  const handleAddressSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const required: (keyof ProfileData)[] = [
      "full_name", "cpf", "phone", "zip_code", "street", "number", "neighborhood", "city", "state",
    ];
    const missing = required.filter((f) => !profile[f]?.trim());
    if (missing.length > 0) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    if (!selectedShipping) {
      setError("Selecione uma opção de frete.");
      return;
    }
    setSaving(true);

    // Save profile
    await supabase.from("profiles").upsert(
      { user_id: user!.id, ...profile },
      { onConflict: "user_id" },
    );

    // Determine shipping cost
    let shippingCostCents = 0;
    let shippingServiceName: string | null = null;
    if (selectedShipping === "retirada") {
      shippingServiceName = "Retirada — Faria Lima Plaza";
    } else {
      const opt = shippingOptions.find((o) => o.id === selectedShipping);
      if (opt) {
        shippingCostCents = opt.price_cents;
        shippingServiceName = `${opt.company_name} ${opt.service_name}`;
      }
    }

    const orderTotalCents = totalCents + shippingCostCents;

    // Create order
    const { data: orderData, error: orderErr } = await supabase
      .from("orders")
      .insert({
        user_id: user!.id,
        status: "pending",
        shipping_method: selectedShipping === "retirada" ? "retirada" : "melhor_envio",
        shipping_cost_cents: shippingCostCents,
        shipping_service_name: shippingServiceName,
        total_cents: orderTotalCents,
        environment: getStripeEnvironment(),
      })
      .select("id")
      .single();

    if (orderErr || !orderData) {
      setError("Erro ao criar pedido. Tente novamente.");
      setSaving(false);
      return;
    }

    const newOrderId = orderData.id;

    // Create order items
    const orderItemsPayload = items.map((it) => ({
      order_id: newOrderId,
      product_variant_id: it.variantId,
      quantity: it.quantity,
      unit_price_cents: it.price_cents,
      label_snapshot: `${it.productName} — ${it.label}`,
    }));

    const { error: itemsErr } = await supabase.from("order_items").insert(orderItemsPayload);
    if (itemsErr) {
      setError("Erro ao salvar itens do pedido.");
      setSaving(false);
      return;
    }

    // Create Stripe checkout session
    const { data: checkoutData, error: checkoutErr } = await supabase.functions.invoke(
      "create-order-checkout",
      {
        body: {
          order_id: newOrderId,
          returnUrl: `${window.location.origin}/minha-conta`,
          environment: getStripeEnvironment(),
        },
      },
    );

    setSaving(false);

    if (checkoutErr || !checkoutData?.clientSecret) {
      let msg = "Erro ao iniciar pagamento.";
      const ctx = (checkoutErr as any)?.context;
      if (ctx && typeof ctx.json === "function") {
        try { const j = await ctx.json(); msg = j.error || msg; } catch {}
      }
      setError(msg);
      return;
    }

    setOrderId(newOrderId);
    setClientSecret(checkoutData.clientSecret as string);
    setStep("payment");
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (items.length === 0 && step === "address") {
    return null; // redirect happens in effect
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 md:py-20">
      <div className="mb-8">
        <Link to="/marketplace" className="text-sm text-muted-foreground hover:text-ember">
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

      {step === "address" ? (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 1 de 2 · Endereço e frete
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Para onde enviamos?
          </h2>

          <form onSubmit={handleAddressSubmit} className="mt-8 space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Nome completo" value={profile.full_name} onChange={(v) => setProfile({ ...profile, full_name: v })} required className="md:col-span-2" />
              <Field label="CPF" value={profile.cpf} onChange={(v) => setProfile({ ...profile, cpf: v })} placeholder="000.000.000-00" required />
              <Field label="Telefone (WhatsApp)" value={profile.phone} onChange={(v) => setProfile({ ...profile, phone: v })} placeholder="(11) 99999-9999" required />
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
                      if (v.replace(/\D/g, "").length === 8) {
                        lookupCep(v).then(() => calculateShipping(v));
                      }
                    }}
                    onBlur={(e) => {
                      lookupCep(e.target.value).then(() => calculateShipping(e.target.value));
                    }}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-ember"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      lookupCep(profile.zip_code).then(() => calculateShipping(profile.zip_code));
                    }}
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
            </div>

            {/* Shipping options */}
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">
                Forma de entrega
              </p>
              <div className="space-y-2">
                <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${selectedShipping === "retirada" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
                  <input
                    type="radio"
                    name="shipping"
                    value="retirada"
                    checked={selectedShipping === "retirada"}
                    onChange={() => setSelectedShipping("retirada")}
                    className="accent-ember"
                  />
                  <MapPin className="h-4 w-4 text-ember shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Retirada grátis</p>
                    <p className="text-xs text-muted-foreground">Faria Lima Plaza — Pinheiros, SP</p>
                  </div>
                  <span className="text-sm font-bold text-ember">R$ 0,00</span>
                </label>

                {shippingLoading && (
                  <div className="flex items-center gap-2 rounded-xl border border-border p-4 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Calculando frete…
                  </div>
                )}

                {!shippingLoading && shippingOptions.map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${selectedShipping === opt.id ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}
                  >
                    <input
                      type="radio"
                      name="shipping"
                      value={opt.id}
                      checked={selectedShipping === opt.id}
                      onChange={() => setSelectedShipping(opt.id)}
                      className="accent-ember"
                    />
                    <Truck className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-foreground">
                        {opt.company_name} {opt.service_name}
                      </p>
                      {opt.delivery_days && (
                        <p className="text-xs text-muted-foreground">
                          Prazo: até {opt.delivery_days} dias úteis
                        </p>
                      )}
                    </div>
                    <span className="text-sm font-bold text-foreground">{brl(opt.price_cents)}</span>
                  </label>
                ))}

                {!shippingLoading && shippingOptions.length === 0 && profile.zip_code.replace(/\D/g, "").length === 8 && (
                  <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                    Não encontramos opções de frete para este CEP. Use a retirada ou tente outro CEP.
                  </p>
                )}
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
            )}

            <div className="flex items-center gap-4 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Ir para pagamento
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-soft md:p-6">
          <p className="mb-4 px-2 text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 2 de 2 · Pagamento via PIX
          </p>
          {paymentError && (
            <p className="mb-4 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{paymentError}</p>
          )}
          {clientSecret && (
            <EmbeddedCheckoutProvider
              stripe={getStripe()}
              options={{ clientSecret }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          )}
        </div>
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
