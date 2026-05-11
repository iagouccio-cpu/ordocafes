import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, FormEvent } from "react";
import { Loader2, Search, MapPin, Copy, CheckCheck, CreditCard, QrCode, MessageCircle } from "lucide-react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useAuth } from "@/contexts/AuthContext";
import { useCart, brl } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile } from "@/lib/profile";
import { WHATSAPP_NUMBER } from "@/lib/site";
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

type Step = "address" | "method" | "card" | "pix";
type Shipping = "retirada" | "combinar";

function ComprarCheckoutPage() {
  const { user } = useAuth();
  const { items, totalCents, clearCart } = useCart();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("address");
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
  const [shipping, setShipping] = useState<Shipping>("retirada");

  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderItemsSnapshot, setOrderItemsSnapshot] = useState<typeof items>([]);
  const [orderShipping, setOrderShipping] = useState<Shipping>("retirada");
  const [orderProfileSnapshot, setOrderProfileSnapshot] = useState<ProfileData | null>(null);

  useEffect(() => {
    if (!loading && items.length === 0 && step === "address") {
      navigate({ to: "/produtos" });
    }
  }, [items, loading, step, navigate]);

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
      }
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

  const handleAddressSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const requiredAlways: (keyof ProfileData)[] = ["full_name", "cpf", "phone"];
    const requiredForShip: (keyof ProfileData)[] = shipping === "combinar"
      ? ["zip_code", "street", "number", "neighborhood", "city", "state"]
      : [];
    const missing = [...requiredAlways, ...requiredForShip].filter((f) => !profile[f]?.trim());
    if (missing.length > 0) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    setSaving(true);

    try {
      await supabase.from("profiles").upsert(
        { user_id: user!.id, ...profile },
        { onConflict: "user_id" },
      );

      const orderTotalCents = totalCents; // frete a combinar fora do checkout
      const { data: orderData, error: orderErr } = await supabase
        .from("orders")
        .insert({
          user_id: user!.id,
          status: "pending_payment",
          shipping_method: shipping === "retirada" ? "pickup" : "combinar",
          shipping_cents: 0,
          shipping_service: shipping === "retirada"
            ? "Retirada — Faria Lima Plaza"
            : "Frete a combinar via WhatsApp",
          subtotal_cents: totalCents,
          total_cents: orderTotalCents,
          ship_full_name: profile.full_name,
          ship_phone: profile.phone,
          ship_cpf: profile.cpf,
          ship_zip: profile.zip_code || null,
          ship_street: profile.street || null,
          ship_number: profile.number || null,
          ship_complement: profile.complement || null,
          ship_neighborhood: profile.neighborhood || null,
          ship_city: profile.city || null,
          ship_state: profile.state || null,
        })
        .select("id")
        .single();

      if (orderErr || !orderData) {
        throw orderErr ?? new Error("Não foi possível criar o pedido.");
      }

      const newOrderId = orderData.id as string;
      const orderItemsPayload = items.map((it) => ({
        order_id: newOrderId,
        variant_id: it.variantId,
        quantity: it.quantity,
        unit_price_cents: it.price_cents,
        subtotal_cents: it.price_cents * it.quantity,
        product_name: it.productName,
        variant_label: it.label,
      }));
      const { error: itemsErr } = await supabase.from("order_items").insert(orderItemsPayload);
      if (itemsErr) throw itemsErr;

      setOrderId(newOrderId);
      setOrderTotal(orderTotalCents);
      setOrderItemsSnapshot(items);
      setOrderShipping(shipping);
      setOrderProfileSnapshot(profile);
      clearCart();
      setStep("method");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao salvar pedido. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const orderRefShort = orderId ? orderId.slice(0, 8).toUpperCase() : "";

  const whatsappLink = (kind: "comprovante" | "frete") => {
    const p = orderProfileSnapshot;
    const itemsText = orderItemsSnapshot
      .map((it) => `• ${it.productName} — ${it.label} × ${it.quantity} (${brl(it.price_cents * it.quantity)})`)
      .join("\n");
    const addressLine = p && orderShipping === "combinar"
      ? `${p.street}, ${p.number}${p.complement ? " " + p.complement : ""} — ${p.neighborhood}, ${p.city}/${p.state} — CEP ${p.zip_code}`
      : "Retirada no Faria Lima Plaza";
    const intro = kind === "comprovante"
      ? "Olá! Acabei de pagar via PIX. Segue o comprovante 👇"
      : "Olá! Quero combinar o frete do meu pedido 👇";
    const msg = `${intro}

*Pedido:* ${orderRefShort}
*Total:* ${brl(orderTotal)}

*Itens:*
${itemsText}

*Entrega:* ${addressLine}
*Nome:* ${p?.full_name ?? "—"}
*CPF:* ${p?.cpf ?? "—"}`;
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  };

  const copyKey = () => {
    navigator.clipboard.writeText(PIX_KEY);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const fetchCardClientSecret = async (): Promise<string> => {
    const { data, error } = await supabase.functions.invoke("create-order-checkout", {
      body: {
        order_id: orderId,
        payment_method: "card",
        environment: getStripeEnvironment(),
      },
    });
    if (error || !data?.clientSecret) {
      throw new Error(error?.message || "Falha ao iniciar pagamento");
    }
    return data.clientSecret as string;
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (items.length === 0 && step === "address") return null;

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

      {step === "address" && (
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

      {step === "address" && (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 1 de 2 · Seus dados e entrega
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Como você quer receber?
          </h2>

          <form onSubmit={handleAddressSubmit} className="mt-8 space-y-6">
            {/* Shipping options */}
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">
                Forma de entrega
              </p>
              <div className="space-y-2">
                <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${shipping === "retirada" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
                  <input type="radio" name="shipping" value="retirada" checked={shipping === "retirada"} onChange={() => setShipping("retirada")} className="accent-ember" />
                  <MapPin className="h-4 w-4 text-ember shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Retirar no Faria Lima Plaza</p>
                    <p className="text-xs text-muted-foreground">Pinheiros, SP — combinamos o horário pelo WhatsApp</p>
                  </div>
                  <span className="text-sm font-bold text-ember">grátis</span>
                </label>

                <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${shipping === "combinar" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
                  <input type="radio" name="shipping" value="combinar" checked={shipping === "combinar"} onChange={() => setShipping("combinar")} className="accent-ember" />
                  <MessageCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Frete a combinar</p>
                    <p className="text-xs text-muted-foreground">Calculamos com você no WhatsApp após o pedido</p>
                  </div>
                  <span className="text-sm font-bold text-muted-foreground">via WhatsApp</span>
                </label>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Nome completo" value={profile.full_name} onChange={(v) => setProfile({ ...profile, full_name: v })} required className="md:col-span-2" />
              <Field label="CPF" value={profile.cpf} onChange={(v) => setProfile({ ...profile, cpf: v })} placeholder="000.000.000-00" required />
              <Field label="Telefone (WhatsApp)" value={profile.phone} onChange={(v) => setProfile({ ...profile, phone: v })} placeholder="(11) 99999-9999" required />
            </div>

            {shipping === "combinar" && (
              <div className="grid gap-4 md:grid-cols-2">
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
                <Field label="Rua" value={profile.street} onChange={(v) => setProfile({ ...profile, street: v })} required />
                <Field label="Número" value={profile.number} onChange={(v) => setProfile({ ...profile, number: v })} required />
                <Field label="Complemento" value={profile.complement} onChange={(v) => setProfile({ ...profile, complement: v })} />
                <Field label="Bairro" value={profile.neighborhood} onChange={(v) => setProfile({ ...profile, neighborhood: v })} required />
                <Field label="Cidade" value={profile.city} onChange={(v) => setProfile({ ...profile, city: v })} required />
                <Field label="UF" value={profile.state} onChange={(v) => setProfile({ ...profile, state: v.toUpperCase().slice(0, 2) })} placeholder="SP" required />
              </div>
            )}

            {error && (
              <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Ir para pagamento
            </button>
          </form>
        </section>
      )}

      {step === "method" && (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 2 de 2 · Pagamento
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Como você quer pagar?
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Pedido <span className="font-mono font-semibold text-foreground">{orderRefShort}</span> · Total {brl(orderTotal)}
            {orderShipping === "combinar" && " (frete será combinado à parte via WhatsApp)"}
          </p>

          <div className="mt-6 grid gap-3 md:grid-cols-2">
            <button
              onClick={() => setStep("pix")}
              className="group flex flex-col items-start gap-2 rounded-2xl border border-border bg-background p-5 text-left transition-colors hover:border-ember"
            >
              <QrCode className="h-6 w-6 text-ember" />
              <p className="font-display text-lg font-bold text-foreground">PIX</p>
              <p className="text-xs text-muted-foreground">
                Pague na hora pela chave CNPJ ou QR code. Envie o comprovante pelo WhatsApp e despachamos o pedido.
              </p>
            </button>

            <button
              onClick={() => setStep("card")}
              className="group flex flex-col items-start gap-2 rounded-2xl border border-border bg-background p-5 text-left transition-colors hover:border-ember"
            >
              <CreditCard className="h-6 w-6 text-ember" />
              <p className="font-display text-lg font-bold text-foreground">Cartão de crédito</p>
              <p className="text-xs text-muted-foreground">
                Pagamento seguro processado pela Stripe direto pelo site.
              </p>
            </button>
          </div>

          {orderShipping === "combinar" && (
            <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-50/50 p-4 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
              <p className="font-semibold">Lembre-se</p>
              <p className="mt-1 text-xs">
                O valor do frete será combinado depois pelo WhatsApp e cobrado à parte. O pagamento aqui cobre apenas os produtos.
              </p>
            </div>
          )}
        </section>
      )}

      {step === "card" && orderId && (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <button
            onClick={() => setStep("method")}
            className="mb-4 text-xs font-semibold text-muted-foreground hover:text-ember"
          >
            ← Trocar forma de pagamento
          </button>
          <h2 className="font-display text-2xl font-bold text-foreground">Pagar com cartão</h2>
          <div className="mt-6">
            <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret: fetchCardClientSecret }}>
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        </section>
      )}

      {step === "pix" && (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <button
            onClick={() => setStep("method")}
            className="mb-4 text-xs font-semibold text-muted-foreground hover:text-ember"
          >
            ← Trocar forma de pagamento
          </button>

          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Pagamento via PIX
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

          <div className="mt-6 grid gap-4 md:grid-cols-[auto,1fr] md:items-center">
            <div className="mx-auto flex h-48 w-48 items-center justify-center rounded-2xl border border-dashed border-border bg-background p-3 text-center text-xs text-muted-foreground">
              <img
                src="/pix-qr.png"
                alt="QR Code PIX Ordo"
                className="h-full w-full object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                  const parent = (e.currentTarget as HTMLImageElement).parentElement;
                  if (parent && !parent.querySelector("[data-fallback]")) {
                    const span = document.createElement("span");
                    span.dataset.fallback = "1";
                    span.textContent = "QR code em breve — use a chave abaixo";
                    parent.appendChild(span);
                  }
                }}
              />
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Chave PIX (CNPJ)
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <p className="flex-1 font-mono text-base font-semibold text-foreground">
                    {PIX_KEY_FORMATTED}
                  </p>
                  <button
                    onClick={copyKey}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:border-ember hover:text-ember transition-colors"
                  >
                    {copied ? (
                      <><CheckCheck className="h-3.5 w-3.5 text-green-600" /> Copiado!</>
                    ) : (
                      <><Copy className="h-3.5 w-3.5" /> Copiar</>
                    )}
                  </button>
                </div>
              </div>

              {orderRefShort && (
                <div className="rounded-xl border border-border bg-background p-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Código do pedido
                  </p>
                  <p className="mt-1 font-mono text-sm text-foreground">{orderRefShort}</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-secondary/60 p-4 text-sm text-muted-foreground space-y-1">
            <p>1. Abra o app do seu banco e pague via PIX usando a chave acima ou escaneando o QR.</p>
            <p>2. Após pagar, clique no botão abaixo para nos enviar o comprovante pelo WhatsApp.</p>
            <p>3. Assim que confirmarmos o pagamento, despachamos seu pedido.</p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={whatsappLink("comprovante")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-green-600 px-7 py-3.5 text-sm font-semibold text-white hover:bg-green-700 transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar comprovante pelo WhatsApp
            </a>
            {orderShipping === "combinar" && (
              <a
                href={whatsappLink("frete")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-border px-7 py-3.5 text-sm font-semibold text-foreground hover:border-ember transition-colors"
              >
                Combinar frete
              </a>
            )}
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
