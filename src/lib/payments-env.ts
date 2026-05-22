// Detects which Mercado Pago environment to use.
// Sandbox in dev/preview; live only on the production domain.

export type PaymentEnvironment = "sandbox" | "live";

export function getPaymentEnvironment(): PaymentEnvironment {
  if (typeof window === "undefined") return "sandbox";
  const host = window.location.hostname;
  const isProd =
    host === "ordocafes.com.br" ||
    host === "www.ordocafes.com.br" ||
    host === "ordocafes.lovable.app";
  return isProd ? "live" : "sandbox";
}

export function isPaymentTestMode(): boolean {
  return getPaymentEnvironment() === "sandbox";
}