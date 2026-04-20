import { useState } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { Link } from "@tanstack/react-router";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  priceId: string;
  customerEmail?: string;
  userId?: string;
  returnUrl?: string;
}

export function StripeEmbeddedCheckout({ priceId, customerEmail, userId, returnUrl }: Props) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsProfile, setNeedsProfile] = useState(false);

  const fetchClientSecret = async (): Promise<string> => {
    const { data, error } = await supabase.functions.invoke("create-checkout", {
      body: {
        priceId,
        customerEmail,
        userId,
        returnUrl,
        environment: getStripeEnvironment(),
      },
    });

    // supabase-js doesn't surface the JSON body on non-2xx — read it from FunctionsHttpError
    if (error) {
      let parsed: { error?: string; missing?: string[] } | null = null;
      const ctx = (error as unknown as { context?: Response }).context;
      if (ctx && typeof ctx.json === "function") {
        try {
          parsed = await ctx.json();
        } catch {
          /* ignore */
        }
      }
      if (parsed?.missing && parsed.missing.length > 0) {
        setNeedsProfile(true);
      }
      const msg = parsed?.error || error.message || "Failed to create checkout session";
      setErrorMsg(msg);
      throw new Error(msg);
    }
    if (!data?.clientSecret) {
      const msg = "Failed to create checkout session";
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
        {needsProfile && (
          <Link
            to="/minha-conta"
            className="mt-4 inline-flex items-center rounded-full bg-ember px-5 py-2.5 text-xs font-semibold text-ember-foreground"
          >
            Completar meus dados
          </Link>
        )}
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
