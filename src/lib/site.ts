// Centraliza links externos para facilitar atualização.
export const WHATSAPP_NUMBER = "5511999999999"; // TODO: substituir pelo número real

export const MERCADO_LIVRE = {
  amber:
    "https://produto.mercadolivre.com.br/MLB-4617132633-cafe-especial-ordo-amber-caramelo-baunilha-e-castanha-_JM",
  bloom:
    "https://produto.mercadolivre.com.br/MLB-4617182823-cafe-especial-ordo-bloom-frutas-vermelhas-_JM",
} as const;

export function whatsappLink(message: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
