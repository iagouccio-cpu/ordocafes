import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, FormEvent } from "react";
import { Loader2, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart, formatBRL } from "@/contexts/CartContext";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile, ShippingProfile } from "@/lib/profile";
import { EcommerceCheckout } from "@/components/EcommerceCheckout";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [{ title: "Checkout — Ordo" }, { name: "robots", content: "noindex" }] }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const { user } = useAuth();
  const { items, totalCents, clear } = useCart();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [method, setMethod] = useState<"pickup" | "melhor_envio">("pickup");
  const [profile, setProfile] = useState<ShippingProfile>({
    full_name: "", cpf: "", phone: "", zip_code: "",
    street: "", number: "", complement: "", neighborhood: "", city: "", state: "",
  });
  const [showPayment, setShowPayment] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    fetchProfile(user.id).then((p) => {
      if (p) setProfile({
        full_name: p.full_name ?? "", cpf: p.cpf ?? "", phone: p.phone ?? "",
        zip_code: p.zip_code ?? "", street: p.street ?? "", number: p.number ?? "",
        complement: p.complement ?? "", neighborhood: p.neighborhood ?? "",
        city: p.city ?? "", state: p.state ?? "",
      });
      setLoading(false);
    });
  }, [user]);

  useEffect(() => {
    if (items.length === 0 && !showPayment) {
      const t = setTimeout(() => navigate({ to: "/comprar" }), 100);
      return () => clearTimeout(t);
    }
  }, [items.length, showPayment, navigate]);

  const lookupCep = async (raw: string) => {
    const cep = raw.replace(/\D/g, "");
    if (cep.length !== 8) return;
    setCepLoading(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = await r.json();
      if (!d.erro) setProfile((p) => ({
        ...p, zip_code: raw, street: d.logradouro || p.street,
        neighborhood: d.bairro || p.neighborhood, city: d.localidade || p.city, state: d.uf || p.state,
      }));
    } finally { setCepLoading(false); }
  };

  const handleContinue = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!profile.full_name?.trim() || !profile.phone?.trim()) {
      setError("Nome e telefone são obrigatórios."); return;
    }
    if (method === "melhor_envio") {
      const req = ["zip_code","street","number","neighborhood","city","state"] as const;
      for (const f of req) if (!profile[f]?.toString().trim()) {
        setError("Preencha o endereço completo para envio."); return;
      }
    }
    if (user) {
      await supabase.from("profiles").upsert({ user_id: user.id, ...profile }, { onConflict: "user_id" });
    }
    setShowPayment(true);
  };

  if (loading) {
    return <div className="flex min-h-[40vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <Link to="/comprar" className="text-sm text-muted-foreground hover:text-ember">← Voltar</Link>
      <h1 className="mt-4 font-display text-3xl font-black md:text-4xl">Checkout</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          {!showPayment ? (
            <form onSubmit={handleContinue} className="space-y-6 rounded-2xl border border-border bg-card p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Entrega</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <label className={`cursor-pointer rounded-xl border p-4 ${method==='pickup'?'border-ember bg-ember/5':'border-border'}`}>
                    <input type="radio" name="m" className="sr-only" checked={method==='pickup'} onChange={()=>setMethod('pickup')} />
                    <p className="font-semibold">Retirada</p>
                    <p className="mt-1 text-xs text-muted-foreground">Faria Lima Plaza, Pinheiros/SP — combinaremos horário por WhatsApp.</p>
                    <p className="mt-2 text-sm font-bold">Grátis</p>
                  </label>
                  <label className={`cursor-pointer rounded-xl border p-4 ${method==='melhor_envio'?'border-ember bg-ember/5':'border-border'}`}>
                    <input type="radio" name="m" className="sr-only" checked={method==='melhor_envio'} onChange={()=>setMethod('melhor_envio')} />
                    <p className="font-semibold">Envio (em breve)</p>
                    <p className="mt-1 text-xs text-muted-foreground">Integração Melhor Envio em configuração. Por ora, frete a combinar — entraremos em contato.</p>
                  </label>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Seus dados</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <Field label="Nome completo *" v={profile.full_name??""} on={(v)=>setProfile({...profile,full_name:v})} className="md:col-span-2" />
                  <Field label="Telefone *" v={profile.phone??""} on={(v)=>setProfile({...profile,phone:v})} placeholder="(11) 99999-9999" />
                  <Field label="CPF" v={profile.cpf??""} on={(v)=>setProfile({...profile,cpf:v})} />
                </div>
              </div>

              {method === "melhor_envio" && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Endereço de entrega</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">CEP *</label>
                      <div className="mt-2 flex gap-2">
                        <input value={profile.zip_code??""} onChange={(e)=>{setProfile({...profile,zip_code:e.target.value});if(e.target.value.replace(/\D/g,"").length===8)lookupCep(e.target.value);}} className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm" />
                        <button type="button" onClick={()=>lookupCep(profile.zip_code??"")} className="rounded-lg border border-border px-3" aria-label="Buscar CEP">
                          {cepLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <Field label="Rua *" v={profile.street??""} on={(v)=>setProfile({...profile,street:v})} />
                    <Field label="Número *" v={profile.number??""} on={(v)=>setProfile({...profile,number:v})} />
                    <Field label="Complemento" v={profile.complement??""} on={(v)=>setProfile({...profile,complement:v})} />
                    <Field label="Bairro *" v={profile.neighborhood??""} on={(v)=>setProfile({...profile,neighborhood:v})} />
                    <Field label="Cidade *" v={profile.city??""} on={(v)=>setProfile({...profile,city:v})} />
                    <Field label="UF *" v={profile.state??""} on={(v)=>setProfile({...profile,state:v.toUpperCase().slice(0,2)})} />
                  </div>
                </div>
              )}

              {error && <p className="text-sm text-destructive">{error}</p>}
              <button type="submit" className="w-full rounded-full bg-ember py-3 text-sm font-semibold text-ember-foreground hover:scale-[1.01]">
                Continuar para pagamento
              </button>
            </form>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-3 md:p-6">
              <p className="mb-4 px-3 pt-2 text-xs font-semibold uppercase tracking-[0.25em] text-ember md:px-0 md:pt-0">Pagamento (Cartão ou PIX)</p>
              <EcommerceCheckout
                items={items.map((i)=>({variantId:i.variantId,quantity:i.quantity}))}
                shipping={{
                  method,
                  full_name: profile.full_name??"",
                  phone: profile.phone??"",
                  cpf: profile.cpf??undefined,
                  zip_code: profile.zip_code??undefined,
                  street: profile.street??undefined,
                  number: profile.number??undefined,
                  complement: profile.complement??undefined,
                  neighborhood: profile.neighborhood??undefined,
                  city: profile.city??undefined,
                  state: profile.state??undefined,
                }}
                returnUrl={`${window.location.origin}/pedido/sucesso?session_id={CHECKOUT_SESSION_ID}`}
              />
              <button onClick={()=>setShowPayment(false)} className="mt-4 text-sm text-muted-foreground hover:text-ember">← Editar dados</button>
            </div>
          )}
        </div>

        <aside className="rounded-2xl border border-border bg-card p-6 h-fit">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">Resumo</p>
          <div className="mt-4 space-y-3">
            {items.map((i)=>(
              <div key={i.variantId} className="flex justify-between text-sm">
                <span>{i.quantity}× {i.productName} <span className="text-muted-foreground">({i.variantLabel})</span></span>
                <span className="font-semibold">{formatBRL(i.unitPriceCents*i.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-border pt-4 flex justify-between">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="font-display text-2xl font-bold">{formatBRL(totalCents)}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({label,v,on,placeholder,className}:{label:string;v:string;on:(v:string)=>void;placeholder?:string;className?:string}) {
  return (
    <div className={className}>
      <label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{label}</label>
      <input value={v} placeholder={placeholder} onChange={(e)=>on(e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-ember" />
    </div>
  );
}
