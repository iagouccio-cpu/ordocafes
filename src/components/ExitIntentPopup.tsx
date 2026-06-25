import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const COUPON = "BEMVINDO10";
const STORAGE_KEY = "ordo_exit_popup_seen";
const SUPPRESS_DAYS = 7;

function hasSeen() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < SUPPRESS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

function markSeen() {
  try { localStorage.setItem(STORAGE_KEY, String(Date.now())); } catch { /* noop */ }
}

export function ExitIntentPopup() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [copied, setCopied] = useState(false);
  const triggered = useRef(false);

  function trigger() {
    if (triggered.current || hasSeen()) return;
    triggered.current = true;
    setOpen(true);
  }

  useEffect(() => {
    // Desktop: mouse sai pelo topo da janela
    function onMouseLeave(e: MouseEvent) {
      if (e.clientY <= 0) trigger();
    }
    document.addEventListener("mouseleave", onMouseLeave);

    // Mobile: dispara após 40s de permanência na página
    const timer = setTimeout(trigger, 40_000);

    return () => {
      document.removeEventListener("mouseleave", onMouseLeave);
      clearTimeout(timer);
    };
  }, []);

  function close() {
    markSeen();
    setOpen(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setStatus("loading");
    const { error } = await supabase
      .from("email_leads")
      .insert({ email: email.trim().toLowerCase(), coupon: COUPON, source: "exit_popup" });
    if (error && error.code !== "23505") {
      // 23505 = unique violation: e-mail já cadastrado, mas ainda entregamos o cupom
      setStatus("error");
      return;
    }
    setStatus("done");
    markSeen();
  }

  function copyCoupon() {
    navigator.clipboard?.writeText(COUPON).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Oferta especial"
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "16px",
        background: "rgba(28, 20, 14, 0.72)",
        WebkitBackdropFilter: "blur(4px)",
        backdropFilter: "blur(4px)",
        animation: "ordo-fade-in 0.25s ease",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div style={{
        background: "var(--ordo-cream, #faf6f0)",
        borderRadius: 20,
        maxWidth: 420,
        width: "calc(100vw - 32px)",
        overflow: "hidden",
        boxShadow: "0 24px 64px rgba(0,0,0,0.4)",
      }}>
        {/* Header */}
        <div style={{
          background: "var(--ordo-ink, #1c140e)",
          padding: "28px 28px 24px",
          textAlign: "center",
          position: "relative",
        }}>
          <button
            onClick={close}
            aria-label="Fechar"
            style={{
              position: "absolute", top: 14, right: 16,
              background: "none", border: "none", cursor: "pointer",
              color: "rgba(250,246,240,0.5)", fontSize: 20, lineHeight: 1, padding: 4,
            }}
          >
            ×
          </button>
          <div style={{ color: "var(--ordo-ember, #c9663f)", fontSize: 32, marginBottom: 8 }}>☕</div>
          <h2 style={{
            fontFamily: "var(--font-display, serif)",
            fontSize: 26, fontWeight: 900, lineHeight: 1.1,
            color: "var(--ordo-cream, #faf6f0)", margin: 0,
          }}>
            Espera — temos um<br />
            <span style={{ color: "var(--ordo-ember, #c9663f)" }}>presente pra você.</span>
          </h2>
          <p style={{
            marginTop: 10, fontSize: 14, lineHeight: 1.55,
            color: "rgba(250,246,240,0.7)",
          }}>
            10% de desconto na sua primeira compra.<br />É só deixar seu e-mail.
          </p>
        </div>

        {/* Body */}
        <div style={{ padding: "24px 28px 28px" }}>
          {status === "done" ? (
            <div style={{ textAlign: "center" }}>
              <p style={{ fontSize: 14, color: "var(--ordo-ink)", marginBottom: 16, lineHeight: 1.5 }}>
                Seu cupom chegou! Copie e use no checkout:
              </p>
              <button
                onClick={copyCoupon}
                style={{
                  display: "block", width: "100%",
                  background: "var(--ordo-ink, #1c140e)",
                  border: "2px dashed rgba(201,102,63,0.6)",
                  borderRadius: 10, padding: "14px 20px",
                  cursor: "pointer", textAlign: "center",
                  transition: "background 0.2s",
                }}
              >
                <span style={{ display: "block", fontSize: 11, color: "rgba(250,246,240,0.5)", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 4 }}>
                  {copied ? "✓ Copiado!" : "Clique para copiar"}
                </span>
                <span style={{ fontFamily: "var(--font-display, serif)", fontSize: 28, fontWeight: 900, color: "var(--ordo-ember, #c9663f)", letterSpacing: "0.08em" }}>
                  {COUPON}
                </span>
              </button>
              <a
                href="/produtos"
                onClick={close}
                style={{
                  display: "block", marginTop: 14, padding: "13px 20px",
                  background: "var(--ordo-ember, #c9663f)", color: "#fff",
                  borderRadius: 9999, textDecoration: "none",
                  fontWeight: 700, fontSize: 14, textAlign: "center",
                }}
              >
                Escolher meu café →
              </a>
            </div>
          ) : (
            <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input
                type="email"
                required
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: "100%", padding: "13px 16px",
                  border: "1.5px solid var(--border, #e2d8cc)",
                  borderRadius: 10, fontSize: 15,
                  background: "white",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
              <button
                type="submit"
                disabled={status === "loading"}
                style={{
                  padding: "14px 20px",
                  background: status === "loading" ? "#b07a5a" : "var(--ordo-ember, #c9663f)",
                  color: "#fff", border: "none", borderRadius: 9999,
                  fontWeight: 700, fontSize: 15, cursor: status === "loading" ? "default" : "pointer",
                  transition: "background 0.2s",
                }}
              >
                {status === "loading" ? "Enviando..." : "Quero meu desconto de 10%"}
              </button>
              {status === "error" && (
                <p style={{ fontSize: 12, color: "#b91c1c", textAlign: "center", margin: 0 }}>
                  Algo deu errado. Tente novamente.
                </p>
              )}
              <button
                type="button"
                onClick={close}
                style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "var(--fg-2, #8a7d6f)", textDecoration: "underline", padding: 0 }}
              >
                Não, obrigado
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
