import logoCream from "@/assets/ordo-logo-cream.png";
import logoInk from "@/assets/ordo-logo-ink.png";

type Props = {
  variant?: "cream" | "ink";
  className?: string;
  alt?: string;
};

export function OrdoLogo({ variant = "cream", className, alt = "Ordo Cafés Especiais" }: Props) {
  const src = variant === "cream" ? logoCream : logoInk;
  return <img src={src} alt={alt} className={className} loading="eager" decoding="async" />;
}
