import { useState } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  items: Array<{ variantId: string; quantity: number }>;
  shipping: {
    method: "pickup" | "melhor_envio";
    full_name: string;
    phone: string;
    cpf?: string;
    zip_code?: string;
    street?: string;
    number?: string;
    complement?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
  };
  returnUrl?: string;
}

export function EcommerceCheckout({ items, shipping, returnUrl }: Props) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchClientSecret = async (): Promise<string> => {
    const { data, error } = await supabase.functions.invoke("create-order-checkout", {
      body: {
        items,
        shipping,
        environment: getStripeEnvironment(),
        returnUrl,
      },
    });
    if (error) {
      let parsed: { error?: string } | null = null;
      const ctx = (error as unknown as { context?: Response }).context;
      if (ctx && typeof ctx.json === "function") {
        try { parsed = await ctx.json(); } catch {}
      }
      const msg = parsed?.error || error.message || "Erro ao criar checkout";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    if (!data?.clientSecret) {
      const msg = "Erro ao criar sessão de pagamento";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    return data.clientSecret as string;
  };

  if (errorMsg) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm">
        <p className="font-semibold text-destructive">Não foi possível abrir o pagamento</p>
        <p className="mt-2 text-muted-foreground">{errorMsg}</p>
      </div>
    );
  }

  return (
    <div id="checkout" className="w-full">
      <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret }}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}
