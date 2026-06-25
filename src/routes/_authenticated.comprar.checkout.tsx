import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { Loader2, Search, MapPin, QrCode, CreditCard, Copy, Check, Clock, Truck, Tag } from "lucide-react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useAuth } from "@/contexts/AuthContext";
import { useCart, brl, type CartItem } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile } from "@/lib/profile";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";

interface AsaasPixData {
  paymentId: string;
  qrCodeImage: string;   // base64 PNG
  qrCodePayload: string; // "Copia e Cola"
  expirationDate: string;
  value: number;
}

interface ShippingOption {
  id: string;
  service_name: string;
  company_name: string;
  price_cents: number;
  delivery_days: number | null;
}

interface Coupon {
  id: string;
  code: string;
  discount_type: "percent" | "fixed" | "bogo";
  discount_value: number;
  min_order_cents: number;
  max_uses: number | null;
  used_count: number;
  valid_until: string | null;
  bogo_product_name: string | null;
  bogo_buy_qty: number | null;
  bogo_get_qty: number | null;
}

/**
 * Calcula o desconto em centavos de um cupom sobre o carrinho.
 * - percent: % do subtotal
 * - fixed: valor fixo (limitado ao subtotal)
 * - bogo: "compre X, leve Y" — a cada (X+Y) unidades do produto-alvo, Y saem grátis
 *   (sempre as unidades mais baratas, em favor do cliente).
 */
function computeDiscountCents(coupon: Coupon | null, items: CartItem[], totalCents: number): number {
  if (!coupon) return 0;
  if (coupon.discount_type === "percent") {
    return Math.round((totalCents * coupon.discount_value) / 100);
  }
  if (coupon.discount_type === "fixed") {
    return Math.min(coupon.discount_value, totalCents);
  }
  if (coupon.discount_type === "bogo") {
    const buy = coupon.bogo_buy_qty ?? 0;
    const get = coupon.bogo_get_qty ?? 0;
    const group = buy + get;
    if (group <= 0 || get <= 0) return 0;
    const target = (coupon.bogo_product_name ?? "").trim().toLowerCase();
    const unitPrices: number[] = [];
    for (const it of items) {
      if (target && it.productName.trim().toLowerCase() !== target) continue;
      for (let i = 0; i < it.quantity; i++) unitPrices.push(it.price_cents);
    }
    const freeUnits = Math.floor(unitPrices.length / group) * get;
    if (freeUnits <= 0) return 0;
    unitPrices.sort((a, b) => a - b); // as mais baratas saem grátis
    let discount = 0;
    for (let i = 0; i < freeUnits; i++) discount += unitPrices[i];
    return discount;
  }
  return 0;
}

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
  const paymentExpandRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState<"shipping" | "address">("shipping");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "card" | null>(null);
  const [paymentReady, setPaymentReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderTotal, setOrderTotal] = useState<number>(0);
  const [cardError, setCardError] = useState<string | null>(null);

  // Asaas PIX
  const [pixData, setPixData] = useState<AsaasPixData | null>(null);
  const [pixLoading, setPixLoading] = useState(false);
  const [pixError, setPixError] = useState<string | null>(null);

  // Snapshot dos itens no momento da criação do pedido
  const [itemsSnapshot, setItemsSnapshot] = useState(items);
  const [totalSnapshot, setTotalSnapshot] = useState(totalCents);

  // Melhor Envio — opções de frete
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [shippingOptionsLoading, setShippingOptionsLoading] = useState(false);
  const [shippingOptionsError, setShippingOptionsError] = useState<string | null>(null);
  const [selectedShipOption, setSelectedShipOption] = useState<ShippingOption | null>(null);

  const [profile, setProfile] = useState<ProfileData>({
    full_name: "", cpf: "", phone: "",
    zip_code: "", street: "", number: "", complement: "",
    neighborhood: "", city: "", state: "",
  });

  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [shipping, setShipping] = useState<"retirada" | "entrega">("retirada");

  // Custo de frete calculado
  const shippingCostCents = shipping === "retirada" ? 0 : (selectedShipOption?.price_cents ?? 0);

  // Cupom de desconto
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [discountSnapshot, setDiscountSnapshot] = useState(0);

  const discountCents = computeDiscountCents(appliedCoupon, items, totalCents);

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    setCouponLoading(true);
    setCouponError(null);
    const { data, error } = await supabase
      .from("coupons")
      .select("id, code, discount_type, discount_value, min_order_cents, max_uses, used_count, valid_until, bogo_product_name, bogo_buy_qty, bogo_get_qty")
      .eq("code", code)
      .eq("active", true)
      .maybeSingle();
    setCouponLoading(false);
    if (error || !data) { setCouponError("Cupom inválido ou expirado."); return; }
    if (data.valid_until && new Date(data.valid_until) < new Date()) { setCouponError("Este cupom expirou."); return; }
    if (data.max_uses != null && data.used_count >= data.max_uses) { setCouponError("Este cupom atingiu o limite de usos."); return; }
    if (totalCents < data.min_order_cents) { setCouponError(`Pedido mínimo de ${brl(data.min_order_cents)} para este cupom.`); return; }
    const coupon = data as Coupon;
    // Para BOGO, valida que o carrinho realmente qualifica (senão o desconto seria R$ 0).
    if (coupon.discount_type === "bogo" && computeDiscountCents(coupon, items, totalCents) <= 0) {
      const group = (coupon.bogo_buy_qty ?? 0) + (coupon.bogo_get_qty ?? 0);
      const produto = coupon.bogo_product_name ?? "produtos";
      setCouponError(`Adicione ${group} pacotes do ${produto} ao carrinho para usar este cupom.`);
      return;
    }
    setAppliedCoupon(coupon);
    setCouponCode("");
  };

  useEffect(() => {
    if (!loading && items.length === 0 && !paymentReady) {
      navigate({ to: "/produtos" });
    }
  }, [items, loading, paymentReady]);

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

  // Recalcula frete se a opção de entrega mudar + já tem CEP
  useEffect(() => {
    if (shipping !== "entrega") {
      setShippingOptions([]);
      setSelectedShipOption(null);
      return;
    }
    const cep = profile.zip_code.replace(/\D/g, "");
    if (cep.length === 8) {
      fetchShippingOptions(cep);
    }
  }, [shipping]);

  const fetchShippingOptions = async (cep: string) => {
    setShippingOptionsLoading(true);
    setShippingOptionsError(null);
    setShippingOptions([]);
    setSelectedShipOption(null);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke("calculate-shipping", {
        body: {
          zip_code: cep,
          // 300g por pacote de café (padrão Ordo)
          items: items.map((it) => ({ weight_grams: 300, quantity: it.quantity })),
        },
      });
      if (fnErr) throw new Error(fnErr.message);
      const opts: ShippingOption[] = data?.options ?? [];
      setShippingOptions(opts);
      if (opts.length > 0) setSelectedShipOption(opts[0]); // mais barato primeiro
    } catch (e) {
      setShippingOptionsError((e as Error).message);
    } finally {
      setShippingOptionsLoading(false);
    }
  };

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
      // Busca opções de frete com o novo CEP
      if (shipping === "entrega") {
        fetchShippingOptions(cep);
      }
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
    if (shipping === "entrega" && shippingOptions.length > 0 && !selectedShipOption) {
      setError("Selecione uma opção de envio.");
      return false;
    }
    return true;
  };

  const handleSelectPayment = async (method: "pix" | "card") => {
    if (paymentReady) {
      setPaymentMethod(method);
      if (method === "pix" && !pixData && orderId) {
        fetchPixData(orderId);
      }
      return;
    }
    if (!validateAddress()) return;

    setPaymentMethod(method);
    setSaving(true);
    setError(null);

    await supabase.from("profiles").upsert(
      { user_id: user!.id, ...profile },
      { onConflict: "user_id" },
    );

    const orderTotalCents = totalCents + shippingCostCents - discountCents;
    const shippingServiceLabel = shipping === "retirada"
      ? "Retirada — Faria Lima Plaza"
      : selectedShipOption
        ? `${selectedShipOption.company_name} — ${selectedShipOption.service_name}${selectedShipOption.delivery_days ? ` (até ${selectedShipOption.delivery_days} dias úteis)` : ""}`
        : "Entrega — Melhor Envio";

    let newOrderId: string | null = null;
    const { data: orderData, error: orderInsertError } = await supabase
      .from("orders")
      .insert({
        user_id: user!.id,
        status: "pending_payment",
        ...(appliedCoupon ? { coupon_id: appliedCoupon.id, discount_cents: discountCents } : {}),
        shipping_method: shipping === "retirada" ? "retirada" : "melhor_envio",
        shipping_cents: shippingCostCents,
        shipping_service: shippingServiceLabel,
        subtotal_cents: totalCents,
        total_cents: orderTotalCents,
        payment_method: method,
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

    if (orderInsertError || !orderData) {
      setSaving(false);
      setError(`Erro ao criar pedido: ${orderInsertError?.message ?? "tente novamente"}`);
      setPaymentMethod(null);
      return;
    }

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
    const { error: itemsError } = await supabase.from("order_items").insert(orderItemsPayload);
    if (itemsError) {
      // Sem itens gravados, PIX/cartão calculam o total errado (subtotal 0).
      // Aborta em vez de seguir para um pagamento quebrado.
      console.error("[Checkout] order_items insert failed:", itemsError.message);
      setSaving(false);
      setError("Não foi possível registrar os itens do pedido. Tente novamente.");
      setPaymentMethod(null);
      return;
    }

    setItemsSnapshot([...items]);
    setTotalSnapshot(totalCents);
    setDiscountSnapshot(discountCents);
    setOrderId(newOrderId);
    setOrderTotal(orderTotalCents);
    setSaving(false);
    setPaymentReady(true);
    setTimeout(() => paymentExpandRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 100);

    if (method === "pix") {
      fetchPixData(newOrderId);
    }
  };

  const fetchPixData = async (oid: string) => {
    setPixLoading(true);
    setPixError(null);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke("create-asaas-pix", {
        body: { order_id: oid, cpf: profile.cpf },
      });
      if (fnErr || !data?.qrCodePayload) {
        let msg = fnErr?.message ?? "Erro ao gerar QR Code PIX";
        const ctx = (fnErr as unknown as { context?: Response })?.context;
        if (ctx && typeof ctx.json === "function") {
          try { const p = await ctx.json(); if (p?.error) msg = p.error; } catch { /* ignore */ }
        }
        setPixError(msg);
      } else {
        setPixData(data as AsaasPixData);
      }
    } catch (e) {
      setPixError((e as Error).message);
    } finally {
      setPixLoading(false);
    }
  };

  const fetchCardClientSecret = async (): Promise<string> => {
    setCardError(null);
    if (!orderId) { setCardError("Pedido não encontrado"); throw new Error("Pedido não encontrado"); }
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
      setCardError(msg);
      throw new Error(msg);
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

  if (items.length === 0 && !paymentReady) return null;

  const totalComFrete = totalCents + shippingCostCents - discountCents;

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

      {/* ── Resumo do pedido ── */}
      <section className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Resumo</p>
        <ul className="mt-3 space-y-2">
          {(paymentReady ? itemsSnapshot : items).map((it) => (
            <li key={it.variantId} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{it.productName} — {it.label} × {it.quantity}</span>
              <span className="font-semibold">{brl(it.price_cents * it.quantity)}</span>
            </li>
          ))}
        </ul>
        {/* Campo de cupom */}
        {!paymentReady && (
          <div className="mt-3 border-t border-border pt-3">
            {appliedCoupon ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-sm text-green-700">
                  <Tag size={13} />
                  <span className="font-semibold">{appliedCoupon.code}</span>
                  <span className="text-xs text-green-600">
                    {appliedCoupon.discount_type === "percent"
                      ? `−${appliedCoupon.discount_value}%`
                      : appliedCoupon.discount_type === "bogo"
                        ? "Compre 3, leve 4"
                        : `−${brl(appliedCoupon.discount_value)}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => { setAppliedCoupon(null); setCouponError(null); }}
                  className="text-xs text-muted-foreground hover:text-destructive"
                >
                  Remover
                </button>
              </div>
            ) : (
              <div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Cupom de desconto"
                    value={couponCode}
                    onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponError(null); }}
                    onKeyDown={(e) => e.key === "Enter" && applyCoupon()}
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-ember"
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={couponLoading || !couponCode.trim()}
                    className="rounded-lg border border-ember px-3 py-2 text-xs font-semibold text-ember hover:bg-ember hover:text-white transition-colors disabled:opacity-50"
                  >
                    {couponLoading ? <Loader2 size={12} className="animate-spin" /> : "Aplicar"}
                  </button>
                </div>
                {couponError && <p className="mt-1.5 text-xs text-destructive">{couponError}</p>}
              </div>
            )}
          </div>
        )}

        <div className="mt-3 space-y-1.5 border-t border-border pt-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-semibold">{brl(paymentReady ? totalSnapshot : totalCents)}</span>
          </div>
          {(shipping === "entrega" || (paymentReady && shippingCostCents > 0)) && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Frete</span>
              <span className="font-semibold">
                {shippingOptionsLoading
                  ? "Calculando…"
                  : brl(shippingCostCents)}
              </span>
            </div>
          )}
          {(paymentReady ? discountSnapshot : discountCents) > 0 && (
            <div className="flex items-center justify-between text-sm text-green-700">
              <span className="flex items-center gap-1"><Tag size={12} /> Desconto</span>
              <span className="font-semibold">−{brl(paymentReady ? discountSnapshot : discountCents)}</span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-bold">
            <span>Total</span>
            <span className="text-base">{brl(paymentReady ? orderTotal : totalComFrete)}</span>
          </div>
        </div>
      </section>

      {/* ── Passo 1 — Entrega ── */}
      <section className="mb-4 rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
        {paymentReady || step === "address" ? (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Entrega</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {shipping === "retirada"
                  ? "Retirada grátis — Faria Lima Plaza"
                  : selectedShipOption
                    ? `${selectedShipOption.company_name} — ${selectedShipOption.service_name} · ${brl(selectedShipOption.price_cents)}`
                    : "Entrega por transportadora"}
              </p>
            </div>
            {!paymentReady && (
              <button type="button" onClick={() => setStep("shipping")} className="text-xs text-ember hover:underline">
                Alterar
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
              Passo 1 de 2 · Forma de entrega
            </p>
            <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
              Como você quer receber?
            </h2>
            <div className="mt-6 space-y-2">
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${shipping === "retirada" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
                <input type="radio" name="shipping" value="retirada" checked={shipping === "retirada"} onChange={() => setShipping("retirada")} className="accent-ember" />
                <MapPin className="h-4 w-4 text-ember shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Retirada grátis</p>
                  <p className="text-xs text-muted-foreground">Faria Lima Plaza — Pinheiros, SP</p>
                </div>
                <span className="text-sm font-bold text-ember">Grátis</span>
              </label>
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${shipping === "entrega" ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}>
                <input type="radio" name="shipping" value="entrega" checked={shipping === "entrega"} onChange={() => setShipping("entrega")} className="accent-ember" />
                <Truck className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Entrega — Correios / Transportadora</p>
                  <p className="text-xs text-muted-foreground">PAC, SEDEX e outras opções. Calcule pelo seu CEP.</p>
                </div>
              </label>
            </div>
            <button
              type="button"
              onClick={() => setStep("address")}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02]"
            >
              Continuar
            </button>
          </>
        )}
      </section>

      {/* ── Passo 2 — Dados + Pagamento ── */}
      {(step === "address" || paymentReady) && (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          {paymentReady ? (
            <div className="flex items-center justify-between pb-6 border-b border-border mb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Dados</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{profile.full_name}</p>
                <p className="text-xs text-muted-foreground">{profile.phone}</p>
              </div>
            </div>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
                Passo 2 de 2 · {shipping === "entrega" ? "Endereço e contato" : "Seus dados de contato"}
              </p>
              <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
                {shipping === "entrega" ? "Para onde enviamos?" : "Como te chamamos?"}
              </h2>

              <div className="mt-8 mb-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Nome completo" value={profile.full_name} onChange={(v) => setProfile({ ...profile, full_name: v })} required className="md:col-span-2" />
                  <Field label="CPF" value={profile.cpf} onChange={(v) => setProfile({ ...profile, cpf: v })} placeholder="000.000.000-00" required />
                  <Field label="Telefone (WhatsApp)" value={profile.phone} onChange={(v) => setProfile({ ...profile, phone: v })} placeholder="(11) 99999-9999" required />

                  {shipping === "entrega" && (
                    <>
                      {/* CEP */}
                      <div className="md:col-span-2">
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

                      {/* ── Opções de frete (Melhor Envio) ── */}
                      {(shippingOptionsLoading || shippingOptions.length > 0 || shippingOptionsError) && (
                        <div className="md:col-span-2">
                          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                            Opções de envio
                          </p>
                          {shippingOptionsLoading && (
                            <div className="flex items-center gap-2 rounded-xl border border-border p-4 text-sm text-muted-foreground">
                              <Loader2 className="h-4 w-4 animate-spin text-ember" />
                              Calculando frete…
                            </div>
                          )}
                          {shippingOptionsError && !shippingOptionsLoading && (
                            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                              Não foi possível calcular o frete automaticamente. Continue para combinar o envio manualmente.
                            </p>
                          )}
                          {!shippingOptionsLoading && shippingOptions.length > 0 && (
                            <div className="space-y-2">
                              {shippingOptions.map((opt) => (
                                <label
                                  key={opt.id}
                                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${selectedShipOption?.id === opt.id ? "border-ember bg-ember/5" : "border-border hover:border-ember/40"}`}
                                >
                                  <input
                                    type="radio"
                                    name="shippingOption"
                                    checked={selectedShipOption?.id === opt.id}
                                    onChange={() => setSelectedShipOption(opt)}
                                    className="accent-ember shrink-0"
                                  />
                                  <Truck className="h-4 w-4 text-muted-foreground shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-foreground">
                                      {opt.company_name} — {opt.service_name}
                                    </p>
                                    {opt.delivery_days != null && (
                                      <p className="text-xs text-muted-foreground">Até {opt.delivery_days} dias úteis</p>
                                    )}
                                  </div>
                                  <span className="text-sm font-bold text-ember shrink-0">{brl(opt.price_cents)}</span>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Endereço completo */}
                      <Field label="Rua" value={profile.street} onChange={(v) => setProfile({ ...profile, street: v })} required className="md:col-span-2" />
                      <Field label="Número" value={profile.number} onChange={(v) => setProfile({ ...profile, number: v })} required />
                      <Field label="Complemento" value={profile.complement} onChange={(v) => setProfile({ ...profile, complement: v })} />
                      <Field label="Bairro" value={profile.neighborhood} onChange={(v) => setProfile({ ...profile, neighborhood: v })} required />
                      <Field label="Cidade" value={profile.city} onChange={(v) => setProfile({ ...profile, city: v })} required />
                      <Field label="UF" value={profile.state} onChange={(v) => setProfile({ ...profile, state: v.toUpperCase().slice(0, 2) })} placeholder="SP" required />
                    </>
                  )}
                </div>
              </div>

              {error && (
                <p className="mb-6 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
              )}
            </>
          )}

          {/* ── Pagamento ── */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
              Forma de pagamento
            </p>
            <div className="space-y-2">

              {/* PIX */}
              <div className={`rounded-xl border overflow-hidden transition-colors ${paymentMethod === "pix" ? "border-ember" : "border-border"}`}>
                <button
                  type="button"
                  onClick={() => handleSelectPayment("pix")}
                  disabled={saving && paymentMethod !== "pix"}
                  className={`w-full flex items-center gap-4 p-4 text-left transition-colors ${paymentMethod === "pix" ? "bg-ember/5" : "hover:bg-secondary/30"}`}
                >
                  <div className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${paymentMethod === "pix" ? "border-ember" : "border-border"}`}>
                    {paymentMethod === "pix" && <div className="h-2 w-2 rounded-full bg-ember" />}
                  </div>
                  <QrCode className="h-4 w-4 text-ember shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">PIX</p>
                    <p className="text-xs text-muted-foreground">Pague no app do seu banco. Confirmação automática.</p>
                  </div>
                  <span className="text-xs font-semibold text-ember">Mais rápido</span>
                </button>
                {paymentMethod === "pix" && (
                  <div ref={paymentExpandRef} className="border-t border-border px-4 pb-4 pt-4">
                    {saving ? (
                      <div className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Criando pedido…
                      </div>
                    ) : paymentReady && orderId ? (
                      <PixSection
                        orderTotal={orderTotal}
                        orderId={orderId}
                        pixData={pixData}
                        pixLoading={pixLoading}
                        pixError={pixError}
                        onRetry={() => fetchPixData(orderId)}
                        navigate={navigate}
                        clearCart={clearCart}
                      />
                    ) : null}
                  </div>
                )}
              </div>

              {/* Cartão */}
              <div className={`rounded-xl border overflow-hidden transition-colors ${paymentMethod === "card" ? "border-ember" : "border-border"}`}>
                <button
                  type="button"
                  onClick={() => { setCardError(null); handleSelectPayment("card"); }}
                  disabled={saving && paymentMethod !== "card"}
                  className={`w-full flex items-center gap-4 p-4 text-left transition-colors ${paymentMethod === "card" ? "bg-ember/5" : "hover:bg-secondary/30"}`}
                >
                  <div className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${paymentMethod === "card" ? "border-ember" : "border-border"}`}>
                    {paymentMethod === "card" && <div className="h-2 w-2 rounded-full bg-ember" />}
                  </div>
                  <CreditCard className="h-4 w-4 text-ember shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Cartão de crédito</p>
                    <p className="text-xs text-muted-foreground">Até 12x. Processado pela Stripe.</p>
                  </div>
                </button>
                {paymentMethod === "card" && (
                  <div ref={paymentExpandRef} className="border-t border-border px-4 pb-4 pt-4">
                    {saving ? (
                      <div className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Criando pedido…
                      </div>
                    ) : cardError ? (
                      <div className="space-y-3 py-2">
                        <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{cardError}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setCardError(null);
                            setPaymentMethod(null);
                            setPaymentReady(false);
                            setOrderId(null);
                            setOrderTotal(0);
                            setTimeout(() => handleSelectPayment("card"), 50);
                          }}
                          className="text-xs font-semibold text-ember hover:underline"
                        >
                          Tentar novamente
                        </button>
                      </div>
                    ) : paymentReady && orderId ? (
                      <div className="rounded-2xl border border-border bg-background p-2 md:p-4">
                        <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret: fetchCardClientSecret }}>
                          <EmbeddedCheckout />
                        </EmbeddedCheckoutProvider>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

            </div>
          </div>
        </section>
      )}
    </div>
  );
}

// ── Countdown ──────────────────────────────────────────────────────────────
function useCountdown(expirationDate?: string) {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  useEffect(() => {
    if (!expirationDate) return;
    const update = () => {
      const diff = Math.max(0, Math.floor((new Date(expirationDate).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [expirationDate]);
  const m = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const s = String(secondsLeft % 60).padStart(2, "0");
  return { display: `${m}:${s}`, expired: secondsLeft === 0 };
}

// ── PixSection ─────────────────────────────────────────────────────────────
function PixSection({
  orderTotal, orderId, pixData, pixLoading, pixError, onRetry, navigate, clearCart,
}: {
  orderTotal: number;
  orderId: string;
  pixData: AsaasPixData | null;
  pixLoading: boolean;
  pixError: string | null;
  onRetry: () => void;
  navigate: ReturnType<typeof useNavigate>;
  clearCart: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [paid, setPaid] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkMsg, setCheckMsg] = useState<string | null>(null);
  const { display: countdown, expired } = useCountdown(pixData?.expirationDate);

  const copy = async () => {
    if (!pixData?.qrCodePayload) return;
    try {
      await navigator.clipboard.writeText(pixData.qrCodePayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* ignore */ }
  };

  const checkPayment = async () => {
    setChecking(true);
    setCheckMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke("check-asaas-payment", {
        body: { order_id: orderId },
      });
      if (error) throw new Error(error.message);
      if (data?.paid) {
        setPaid(true);
        clearCart();
        navigate({ to: "/pedido/sucesso", search: { order_id: orderId } });
      } else {
        setCheckMsg("Pagamento ainda não confirmado. Aguarde alguns instantes e tente novamente.");
      }
    } catch {
      setCheckMsg("Erro ao verificar. Tente novamente.");
    } finally {
      setChecking(false);
    }
  };

  // Polling a cada 5s
  useEffect(() => {
    if (!pixData || paid) return;
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("orders")
        .select("status")
        .eq("id", orderId)
        .maybeSingle();
      if (data?.status === "paid") {
        setPaid(true);
        clearCart();
        clearInterval(interval);
        navigate({ to: "/pedido/sucesso", search: { order_id: orderId } });
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [pixData, paid, orderId]);

  if (pixLoading) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-ember" />
        <p className="text-sm">Gerando QR Code PIX…</p>
      </div>
    );
  }

  if (pixError) {
    return (
      <div className="space-y-3 py-2">
        <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{pixError}</p>
        <button onClick={onRetry} className="text-xs font-semibold text-ember hover:underline">
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!pixData) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-ember" />
          <p className="font-semibold text-foreground">Pague via PIX</p>
        </div>
        {!expired && (
          <div className="flex items-center gap-1.5 rounded-full bg-ember/10 px-3 py-1 text-xs font-semibold text-ember">
            <Clock className="h-3.5 w-3.5" />
            {countdown}
          </div>
        )}
      </div>

      {expired ? (
        <div className="space-y-3 py-2">
          <p className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
            QR Code expirado. Gere um novo para continuar.
          </p>
          <button onClick={onRetry} className="text-xs font-semibold text-ember hover:underline">
            Gerar novo QR Code
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-secondary/30 p-5">
          <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
            <div className="shrink-0 rounded-xl border border-border bg-white p-2">
              <img
                src={`data:image/png;base64,${pixData.qrCodeImage}`}
                alt="QR Code PIX"
                className="h-40 w-40 object-contain"
              />
            </div>
            <div className="flex-1 space-y-4 w-full">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Valor a pagar</p>
                <p className="mt-1 font-display text-2xl font-black text-foreground">{brl(orderTotal)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">PIX Copia e Cola</p>
                <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-3">
                  <code className="flex-1 truncate text-xs font-mono text-muted-foreground">
                    {pixData.qrCodePayload.slice(0, 40)}…
                  </code>
                  <button
                    onClick={copy}
                    className="inline-flex items-center gap-1.5 rounded-md bg-ember px-3 py-1.5 text-xs font-semibold text-ember-foreground shrink-0"
                  >
                    {copied ? <><Check className="h-3.5 w-3.5" /> Copiado</> : <><Copy className="h-3.5 w-3.5" /> Copiar</>}
                  </button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Ref: <span className="font-mono">{orderId.slice(0, 8)}</span>
              </p>
            </div>
          </div>
          <p className="mt-4 text-xs text-center text-muted-foreground">
            A confirmação é automática. Se demorar, clique no botão abaixo.
          </p>
        </div>
      )}

      {pixData && !expired && (
        <div className="mt-4 flex flex-col items-center gap-2">
          <button
            onClick={checkPayment}
            disabled={checking}
            className="inline-flex items-center gap-2 rounded-full border border-ember px-6 py-3 text-sm font-semibold text-ember hover:bg-ember hover:text-ember-foreground transition-colors disabled:opacity-60"
          >
            {checking
              ? <><Loader2 className="h-4 w-4 animate-spin" /> Verificando…</>
              : <><Check className="h-4 w-4" /> Já paguei — verificar agora</>}
          </button>
          {checkMsg && <p className="text-xs text-center text-muted-foreground">{checkMsg}</p>}
        </div>
      )}
    </div>
  );
}

// ── Field ──────────────────────────────────────────────────────────────────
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
