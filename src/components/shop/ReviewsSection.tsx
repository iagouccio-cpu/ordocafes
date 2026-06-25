import { useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export interface Review {
  id: string;
  author_name: string;
  author_initials: string;
  rating: number;
  body: string;
  verified_purchase: boolean;
  is_featured: boolean;
  created_at: string;
}

// ── Estrelas ───────────────────────────────────────────────────────────────
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span aria-label={`${rating} de 5 estrelas`} style={{ display: "inline-flex", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <span key={s} style={{ fontSize: size, color: s <= rating ? "var(--ordo-ember)" : "var(--border)", lineHeight: 1 }}>
          ★
        </span>
      ))}
    </span>
  );
}

// ── Card individual ────────────────────────────────────────────────────────
export function ReviewCard({ review, dark = false }: { review: Review; dark?: boolean }) {
  const fg1 = dark ? "var(--ordo-cream)" : "var(--fg-1)";
  const fg2 = dark ? "color-mix(in oklab, var(--ordo-cream) 70%, transparent)" : "var(--fg-2)";
  const bg  = dark ? "color-mix(in oklab, white 6%, transparent)" : "white";
  const border = dark ? "color-mix(in oklab, white 12%, transparent)" : "var(--border)";

  return (
    <article style={{
      background: bg, borderRadius: 16, border: `1px solid ${border}`,
      padding: 24, display: "flex", flexDirection: "column", gap: 16,
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        {/* Avatar */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 9999, flexShrink: 0,
            background: "var(--ordo-ember)", display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 13, fontWeight: 700, color: "var(--ordo-cream)", letterSpacing: "0.05em",
          }}>
            {review.author_initials}
          </div>
          <div>
            <p style={{ fontSize: 14, fontWeight: 600, color: fg1, margin: 0 }}>{review.author_name}</p>
            {review.verified_purchase && (
              <p style={{ fontSize: 11, color: "var(--ordo-ember)", margin: 0, marginTop: 2, fontWeight: 500 }}>
                ✓ Compra verificada
              </p>
            )}
          </div>
        </div>
        <Stars rating={review.rating} />
      </div>

      <p style={{ fontSize: 14, lineHeight: 1.7, color: fg2, margin: 0 }}>
        "{review.body}"
      </p>
    </article>
  );
}

// ── Formulário de avaliação (só para quem comprou) ─────────────────────────
interface ReviewFormProps {
  productId: string;
  userId: string;
  authorName: string;
  authorInitials: string;
  onSubmitted: () => void;
}

export function ReviewForm({ productId, userId, authorName, authorInitials, onSubmitted }: ReviewFormProps) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) { setError("Selecione uma nota de 1 a 5 estrelas."); return; }
    if (body.trim().length < 10) { setError("Escreva pelo menos 10 caracteres."); return; }
    setSubmitting(true);
    setError(null);

    const { error: err } = await supabase.from("product_reviews").insert({
      product_id: productId,
      user_id: userId,
      author_name: authorName,
      author_initials: authorInitials,
      rating,
      body: body.trim(),
      verified_purchase: true,
      is_featured: false,
    });

    if (err) {
      setError("Erro ao enviar avaliação. Tente novamente.");
      setSubmitting(false);
    } else {
      onSubmitted();
    }
  };

  const active = "var(--ordo-ember)";
  const inactive = "var(--border)";

  return (
    <form onSubmit={handleSubmit} style={{ background: "white", border: "1px solid var(--border)", borderRadius: 16, padding: 24, marginBottom: 32 }}>
      <p style={{ fontSize: 14, fontWeight: 700, color: "var(--ordo-ink)", marginBottom: 16, marginTop: 0 }}>
        Deixe sua avaliação
      </p>

      {/* Star selector */}
      <div style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--fg-3)", marginBottom: 8 }}>Nota</p>
        <div style={{ display: "flex", gap: 6 }}>
          {[1, 2, 3, 4, 5].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setRating(s)}
              onMouseEnter={() => setHovered(s)}
              onMouseLeave={() => setHovered(0)}
              style={{ fontSize: 32, lineHeight: 1, background: "none", border: "none", cursor: "pointer", padding: "2px 4px", color: s <= (hovered || rating) ? active : inactive, transition: "color 120ms" }}
              aria-label={`${s} estrela${s > 1 ? "s" : ""}`}
            >★</button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--fg-3)", marginBottom: 8 }}>Seu comentário</p>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Como foi a experiência com esse café?"
          rows={4}
          style={{ width: "100%", resize: "vertical", borderRadius: 10, border: "1px solid var(--border)", padding: "10px 14px", fontSize: 14, lineHeight: 1.6, color: "var(--fg-1)", outline: "none", fontFamily: "inherit", boxSizing: "border-box" }}
        />
      </div>

      {error && <p style={{ fontSize: 13, color: "#dc2626", marginBottom: 12 }}>{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        style={{ display: "inline-flex", alignItems: "center", gap: 8, borderRadius: 9999, padding: "10px 20px", fontSize: 14, fontWeight: 700, background: "var(--ordo-ember)", color: "var(--ordo-cream)", border: "none", cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1 }}
      >
        {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
        {submitting ? "Enviando…" : "Publicar avaliação"}
      </button>
    </form>
  );
}

// ── Seção completa (para página do produto) ────────────────────────────────
export function ReviewsSection({ productId }: { productId: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!productId) return;
    supabase
      .from("product_reviews")
      .select("id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at")
      .eq("product_id", productId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setReviews((data ?? []) as Review[]);
        setLoading(false);
      });
  }, [productId]);

  const avg = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  if (loading) return null;
  if (reviews.length === 0) return (
    <p style={{ fontSize: 14, color: "var(--fg-3)", textAlign: "center", padding: "40px 0" }}>
      Seja o primeiro a avaliar este café.
    </p>
  );

  return (
    <div>
      {/* Stats */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 32 }}>
        <span style={{ fontFamily: "var(--font-display)", fontSize: 48, fontWeight: 400, color: "var(--ordo-ink)", lineHeight: 1 }}>
          {avg}
        </span>
        <div>
          <Stars rating={Math.round(Number(avg))} size={18} />
          <p style={{ fontSize: 13, color: "var(--fg-3)", margin: "4px 0 0" }}>
            {reviews.length} {reviews.length === 1 ? "avaliação" : "avaliações"}
          </p>
        </div>
      </div>

      {/* Cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {reviews.map((r) => (
          <ReviewCard key={r.id} review={r} />
        ))}
      </div>
    </div>
  );
}
